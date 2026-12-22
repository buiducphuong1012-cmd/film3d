"""Tài khoản người xem: đăng ký, đăng nhập, phim đã lưu / yêu thích / theo dõi, thông báo."""
import re
from datetime import datetime, timezone
from typing import Literal

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field, field_validator
from pymongo.errors import DuplicateKeyError

from . import db
from .auth import (add_fail, check_rate, clear_session, hash_password, require_user, set_session,
                   verify_password)

router = APIRouter(prefix="/api")
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
LISTS = {"saved": "saved", "liked": "liked", "follows": "follows"}
ListName = Literal["saved", "liked", "follows"]


def now():
    return datetime.now(timezone.utc)


def user_out(u: dict) -> dict:
    return {"id": str(u["_id"]), "email": u["email"], "name": u["name"],
            "created_at": u["created_at"].isoformat(),
            "saved": u.get("saved", []), "liked": u.get("liked", []), "follows": u.get("follows", [])}


class RegisterIn(BaseModel):
    email: str = Field(max_length=120)
    name: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=6, max_length=128)

    @field_validator("email")
    @classmethod
    def email_ok(cls, v):
        v = v.strip().lower()
        if not EMAIL.match(v):
            raise ValueError("Email không hợp lệ")
        return v


class LoginIn(BaseModel):
    email: str = Field(max_length=120)
    password: str = Field(max_length=128)


@router.post("/auth/register", status_code=201)
async def register(body: RegisterIn, resp: Response):
    u = {"email": body.email, "name": body.name.strip(), "password_hash": hash_password(body.password),
         "saved": [], "liked": [], "follows": [], "created_at": now()}
    try:
        r = await db.get_db().users.insert_one(u)
    except DuplicateKeyError:
        raise HTTPException(409, "Email này đã được đăng ký")
    u["_id"] = r.inserted_id
    set_session(resp, u)
    return user_out(u)


@router.post("/auth/login")
async def login(body: LoginIn, request: Request, resp: Response):
    email = body.email.strip().lower()
    key = f"{request.client.host if request.client else ''}|{email}"
    check_rate(key)
    u = await db.get_db().users.find_one({"email": email})
    if not u or not verify_password(body.password, u["password_hash"]):
        add_fail(key)
        raise HTTPException(401, "Sai email hoặc mật khẩu")
    if u.get("blocked"):  # kiểm tra sau mật khẩu, để người lạ không dò được tài khoản nào bị chặn
        raise HTTPException(403, "Tài khoản này đã bị chặn")
    set_session(resp, u)
    return user_out(u)


@router.post("/auth/logout")
async def logout(resp: Response):
    clear_session(resp)
    return {"ok": True}


async def _my_notifications(user: dict) -> dict:
    """Điều kiện lọc thông báo của người dùng, bỏ thông báo của phim hoặc tập đang tạm ẩn (hiện lại thì thấy lại)."""
    movies = db.get_db().movies
    q = {"user_id": user["_id"], "movie_id": {"$nin": await movies.distinct("id", {"hidden": True})}}
    cur = await movies.aggregate([
        {"$match": {"seasons.episodes.hidden": True}}, {"$unwind": "$seasons"}, {"$unwind": "$seasons.episodes"},
        {"$match": {"seasons.episodes.hidden": True}},
        {"$project": {"_id": 0, "movie_id": "$id", "season": "$seasons.number", "episode": "$seasons.episodes.number"}}])
    episodes = await cur.to_list()
    return {**q, "$nor": episodes} if episodes else q


@router.get("/me")
async def me(user: dict = Depends(require_user)):
    unread = await db.get_db().notifications.count_documents({**await _my_notifications(user), "read": False})
    return {**user_out(user), "unread": unread}


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)


@router.post("/me/profile")
async def update_profile(body: ProfileIn, user: dict = Depends(require_user)):
    await db.get_db().users.update_one({"_id": user["_id"]}, {"$set": {"name": body.name.strip()}})
    return {"ok": True, "name": body.name.strip()}


class PasswordIn(BaseModel):
    old_password: str = Field(max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


@router.post("/me/password")
async def change_password(body: PasswordIn, resp: Response, user: dict = Depends(require_user)):
    if not verify_password(body.old_password, user["password_hash"]):
        raise HTTPException(400, "Mật khẩu hiện tại không đúng")
    user["password_hash"] = hash_password(body.new_password)
    await db.get_db().users.update_one({"_id": user["_id"]}, {"$set": {"password_hash": user["password_hash"]}})
    set_session(resp, user)  # phiên trên các máy khác hết hiệu lực, máy này vẫn đăng nhập
    return {"ok": True}


async def _movie_exists(movie_id: int):
    from .main import VISIBLE
    if not await db.get_db().movies.find_one({"id": movie_id, **VISIBLE}, {"_id": 1}):
        raise HTTPException(404, "Không tìm thấy phim")


@router.put("/me/{name}/{movie_id}")
async def add_to_list(name: ListName, movie_id: int, user: dict = Depends(require_user)):
    await _movie_exists(movie_id)
    # Đưa lên đầu danh sách (mới nhất trước); chỉ cộng lượt thích nếu trước đó chưa thích
    r = await db.get_db().users.update_one({"_id": user["_id"], name: {"$ne": movie_id}},
                                           {"$push": {name: {"$each": [movie_id], "$position": 0}}})
    if r.modified_count and name == "liked":
        await db.get_db().movies.update_one({"id": movie_id}, {"$inc": {"likes": 1}})
    return {"ok": True, "on": True}


@router.delete("/me/{name}/{movie_id}")
async def remove_from_list(name: ListName, movie_id: int, user: dict = Depends(require_user)):
    r = await db.get_db().users.update_one({"_id": user["_id"], name: movie_id}, {"$pull": {name: movie_id}})
    if r.modified_count and name == "liked":
        await db.get_db().movies.update_one({"id": movie_id, "likes": {"$gt": 0}}, {"$inc": {"likes": -1}})
    return {"ok": True, "on": False}


@router.get("/me/{name}")
async def get_list(name: ListName, user: dict = Depends(require_user)):
    from .main import LIST_PROJECT, VISIBLE  # tránh import vòng
    ids = user.get(name, [])
    if not ids:
        return {"items": []}
    cursor = await db.get_db().movies.aggregate([{"$match": {"id": {"$in": ids}, **VISIBLE}}, {"$project": LIST_PROJECT}])
    by_id = {m["id"]: m for m in await cursor.to_list()}
    return {"items": [by_id[i] for i in ids if i in by_id]}


@router.get("/me/notifications/list")
async def notifications(limit: int = Query(30, ge=1, le=100), user: dict = Depends(require_user)):
    col = db.get_db().notifications
    items, mine = [], await _my_notifications(user)
    async for n in col.find(mine).sort("created_at", -1).limit(limit):
        items.append({"id": str(n["_id"]), "movie_id": n["movie_id"], "movie_slug": n.get("movie_slug", ""),
                      "movie_title": n.get("movie_title", ""), "season": n.get("season"), "episode": n.get("episode"),
                      "text": n.get("text", ""), "read": n.get("read", False), "created_at": n["created_at"].isoformat()})
    unread = await col.count_documents({**mine, "read": False})
    return {"items": items, "unread": unread}


class ReadIn(BaseModel):
    ids: list[str] = Field(default_factory=list, max_length=100)  # rỗng = đánh dấu tất cả


@router.post("/me/notifications/read")
async def mark_read(body: ReadIn, user: dict = Depends(require_user)):
    q: dict = {"user_id": user["_id"], "read": False}
    if body.ids:
        try:
            q["_id"] = {"$in": [ObjectId(i) for i in body.ids]}
        except InvalidId:
            raise HTTPException(400, "id không hợp lệ")
    await db.get_db().notifications.update_many(q, {"$set": {"read": True}})
    return {"ok": True}
