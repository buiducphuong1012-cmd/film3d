"""Báo lỗi phim/tập từ người xem. Mỗi lần gửi tạo một bản ghi trong collection `reports`
để trang admin sau này xem và xử lý (status: new -> seen -> fixed | rejected).

Chống spam (đếm trong MongoDB nên vẫn đúng khi chạy nhiều tiến trình):
- Theo IP: khách tối đa ANON_LIMIT lần / 10 phút, người đã đăng nhập tối đa USER_LIMIT lần / 10 phút.
- Cùng người (IP hoặc tài khoản) báo cùng một lỗi cho cùng tập trong 10 phút thì chỉ ghi 1 lần.
- Ô ẩn `website` (honeypot): bot điền vào thì bỏ qua, không ghi.
"""
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from . import db
from .auth import current_user

router = APIRouter(prefix="/api/reports")

REASONS = {
    "video": "Video không phát",
    "wrong_episode": "Sai tập / sai phim",
    "subtitle": "Phụ đề lỗi",
    "audio": "Âm thanh lỗi",
    "info": "Sai thông tin phim",
    "other": "Khác",
}
WINDOW = timedelta(minutes=10)
ANON_LIMIT = 5
USER_LIMIT = 20


class ReportIn(BaseModel):
    movie_id: int
    season: int | None = Field(None, ge=1, le=1000)
    episode: int | None = Field(None, ge=0, le=100000)
    reason: Literal["video", "wrong_episode", "subtitle", "audio", "info", "other"]
    note: str = Field("", max_length=500)
    page_url: str = Field("", max_length=500)
    website: str = Field("", max_length=200)  # honeypot, người thật để trống


def client_ip(request: Request) -> str:
    # Sau proxy (Render, nginx) IP thật nằm ở X-Forwarded-For
    fwd = request.headers.get("x-forwarded-for", "")
    if fwd:
        return fwd.split(",")[0].strip()[:64]
    return request.client.host if request.client else ""


@router.get("/reasons")
async def reasons():
    return [{"key": k, "label": v} for k, v in REASONS.items()]


@router.post("")
async def create_report(body: ReportIn, request: Request):
    from .main import VISIBLE
    if body.website:
        return {"ok": True}
    note = body.note.strip()
    if body.reason == "other" and len(note) < 5:
        raise HTTPException(422, "Bạn mô tả lỗi giúp mình (ít nhất 5 ký tự)")

    d = db.get_db()
    movie = await d.movies.find_one({"id": body.movie_id, **VISIBLE}, {"_id": 0, "id": 1, "slug": 1, "title": 1})
    if not movie:
        raise HTTPException(404, "Không tìm thấy phim")

    user = await current_user(request)
    ip = client_ip(request)
    now = datetime.now(timezone.utc)
    since = now - WINDOW
    who = {"user_id": str(user["_id"])} if user else {"ip": ip, "user_id": None}

    if await d.reports.count_documents({**who, "created_at": {"$gte": since}}) >= (USER_LIMIT if user else ANON_LIMIT):
        raise HTTPException(429, "Bạn gửi báo lỗi hơi nhiều, thử lại sau ít phút nhé")

    same = {**who, "movie_id": body.movie_id, "season": body.season, "episode": body.episode,
            "reason": body.reason, "created_at": {"$gte": since}}
    if await d.reports.find_one(same, {"_id": 1}):
        return {"ok": True, "duplicate": True}

    doc = {
        "movie_id": movie["id"], "movie_slug": movie["slug"], "movie_title": movie["title"],
        "season": body.season, "episode": body.episode,
        "reason": body.reason, "reason_label": REASONS[body.reason], "note": note,
        "page_url": body.page_url.strip(),
        "user_id": str(user["_id"]) if user else None,
        "user_name": user["name"] if user else None,
        "ip": ip, "user_agent": request.headers.get("user-agent", "")[:300],
        "status": "new", "created_at": now, "updated_at": now,
    }
    r = await d.reports.insert_one(doc)
    return {"ok": True, "id": str(r.inserted_id)}
