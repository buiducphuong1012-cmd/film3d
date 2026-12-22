"""Mật khẩu (scrypt) và phiên đăng nhập (cookie ký HMAC). Chỉ dùng thư viện chuẩn."""
import base64
import hashlib
import hmac
import json
import logging
import secrets
import time

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException, Request, Response

from . import db
from .config import settings

log = logging.getLogger("phim3d.auth")
COOKIE = "phim3d_session"

if settings.auth_secret:
    _SECRET = settings.auth_secret.encode()
else:
    _SECRET = secrets.token_bytes(32)
    log.warning("Chưa đặt AUTH_SECRET trong .env: dùng khoá tạm, khởi động lại là mọi người bị đăng xuất.")

_N, _R, _P = 2**14, 8, 1


def hash_password(pw: str) -> str:
    salt = secrets.token_bytes(16)
    h = hashlib.scrypt(pw.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return f"scrypt${_N}${_R}${_P}${base64.b64encode(salt).decode()}${base64.b64encode(h).decode()}"


def verify_password(pw: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, h = stored.split("$")
        got = hashlib.scrypt(pw.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=32)
        return hmac.compare_digest(got, base64.b64decode(h))
    except (ValueError, TypeError):
        return False


def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def _unb64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def make_token(user_id: str, pw_hash: str) -> str:
    # pv = 8 ký tự đầu của chữ ký mật khẩu: đổi mật khẩu thì các phiên cũ hết hiệu lực
    body = json.dumps({"u": user_id, "e": int(time.time()) + settings.session_days * 86400,
                       "pv": hashlib.sha256(pw_hash.encode()).hexdigest()[:8]}, separators=(",", ":")).encode()
    sig = hmac.new(_SECRET, body, hashlib.sha256).digest()
    return f"{_b64(body)}.{_b64(sig)}"


def read_token(tok: str) -> dict | None:
    try:
        body_s, sig_s = tok.split(".")
        body = _unb64(body_s)
        if not hmac.compare_digest(hmac.new(_SECRET, body, hashlib.sha256).digest(), _unb64(sig_s)):
            return None
        data = json.loads(body)
        return data if data.get("e", 0) > time.time() else None
    except (ValueError, TypeError):
        return None


def set_session(resp: Response, user: dict):
    resp.set_cookie(COOKIE, make_token(str(user["_id"]), user["password_hash"]),
                    max_age=settings.session_days * 86400, httponly=True, samesite="lax",
                    secure=settings.cookie_secure, path="/")


def clear_session(resp: Response):
    resp.delete_cookie(COOKIE, path="/")


async def current_user(request: Request) -> dict | None:
    data = read_token(request.cookies.get(COOKIE, ""))
    if not data:
        return None
    try:
        user = await db.get_db().users.find_one({"_id": ObjectId(data["u"])})
    except (InvalidId, KeyError):
        return None
    if not user or user.get("blocked"):  # admin chặn: phiên đang mở cũng hết hiệu lực
        return None
    if hashlib.sha256(user["password_hash"].encode()).hexdigest()[:8] != data.get("pv"):
        return None
    return user


async def require_user(request: Request) -> dict:
    user = await current_user(request)
    if not user:
        raise HTTPException(401, "Bạn cần đăng nhập")
    return user


# Chống dò mật khẩu: tối đa 10 lần sai / 10 phút cho mỗi IP + email
_fails: dict[str, list[float]] = {}


def check_rate(key: str):
    now = time.time()
    _fails[key] = [t for t in _fails.get(key, []) if now - t < 600]
    if len(_fails[key]) >= 10:
        raise HTTPException(429, "Sai quá nhiều lần, thử lại sau 10 phút")


def add_fail(key: str):
    _fails.setdefault(key, []).append(time.time())
