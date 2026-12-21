"""API cho web phim Phim3D.

Chạy:  uvicorn app.main:app --reload --port 3000   (trong thư mục backend)
Trang web được phục vụ ở http://localhost:3000, API ở /api/...
"""
import re
from contextlib import asynccontextmanager
from pathlib import Path
from datetime import datetime, timezone
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import db
from .account import router as account_router
from .history import router as history_router
from .reports import router as reports_router
from .auth import current_user
from .config import settings
from .text import no_accent


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.connect()
    yield
    await db.close()


app = FastAPI(title="Phim3D API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

MovieType = Literal["bo", "le", "3d", "hh"]

# Trường trả về cho danh sách (không kèm toàn bộ tập để nhẹ)
LIST_PROJECT = {
    "_id": 0, "id": 1, "slug": 1, "title": 1, "origin_title": 1, "type": 1, "year": 1, "genres": 1,
    "quality": 1, "rating": 1, "description": 1, "poster_url": 1, "banner_url": 1, "status": 1,
    "views": 1, "likes": 1, "schedule_days": 1, "updated_at": 1, "next_season": 1, "style": 1,
    "season_count": {"$size": {"$ifNull": ["$seasons", []]}},
    "episode_total": {"$sum": {"$map": {"input": {"$ifNull": ["$seasons", []]}, "as": "s",
                                         "in": {"$size": {"$ifNull": ["$$s.episodes", []]}}}}},
}
# Phim chỉ hiện trên web khi đã có ít nhất 1 tập tải xong. Crawler chỉ ghi tập vào phim sau khi
# tải + đẩy lên HF xong, nên phim vừa tạo hoặc đang crawl tập đầu tiên sẽ chưa hiện.
VISIBLE = {"seasons.episodes.0": {"$exists": True}}

SORTS = {"new": {"updated_at": -1, "id": -1}, "top": {"rating": -1, "id": -1}, "views": {"views": -1, "id": -1}}


@app.get("/api/health")
async def health():
    await db.get_db().command("ping")
    return {"ok": True}


@app.get("/api/movies")
async def list_movies(
    type: MovieType | None = None,
    q: str | None = Query(None, max_length=100),
    genre: str | None = Query(None, max_length=50),
    sort: Literal["new", "top", "views"] = "new",
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=200),
):
    match: dict = dict(VISIBLE)
    if type:
        match["type"] = type
    if genre:
        match["genres"] = genre
    if q and q.strip():
        match["search_text"] = {"$regex": re.escape(no_accent(q))}
    col = db.get_db().movies
    total = await col.count_documents(match)
    cursor = await col.aggregate([
        {"$match": match}, {"$sort": SORTS[sort]},
        {"$skip": (page - 1) * limit}, {"$limit": limit}, {"$project": LIST_PROJECT},
    ])
    items = await cursor.to_list()
    return {"items": items, "total": total, "page": page, "limit": limit}


@app.get("/api/schedule")
async def schedule(day: int = Query(..., ge=0, le=6, description="0 = Thứ 2 ... 6 = Chủ nhật")):
    cursor = await db.get_db().movies.aggregate([
        {"$match": {"schedule_days": day, **VISIBLE}}, {"$sort": {"updated_at": -1}}, {"$limit": 30}, {"$project": LIST_PROJECT},
    ])
    return {"items": await cursor.to_list()}


def _clean(doc: dict | None) -> dict:
    if not doc:
        raise HTTPException(404, "Không tìm thấy phim")
    doc["seasons"] = [s for s in doc.get("seasons", []) if s.get("episodes")]
    return doc


async def _movie_or_404(movie_id: int) -> dict:
    return _clean(await db.get_db().movies.find_one({"id": movie_id, **VISIBLE},
                                                    {"_id": 0, "search_text": 0, "source": 0}))


@app.get("/api/movies/slug/{slug}")
async def get_movie_by_slug(slug: str):
    return _clean(await db.get_db().movies.find_one({"slug": slug, **VISIBLE},
                                                    {"_id": 0, "search_text": 0, "source": 0}))


@app.get("/api/movies/{movie_id}")
async def get_movie(movie_id: int):
    return await _movie_or_404(movie_id)


@app.post("/api/movies/{movie_id}/view")
async def add_view(movie_id: int):
    r = await db.get_db().movies.update_one({"id": movie_id}, {"$inc": {"views": 1}})
    if not r.matched_count:
        raise HTTPException(404, "Không tìm thấy phim")
    return {"ok": True}


class CommentIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    content: str = Field(min_length=1, max_length=1000)
    season: int | None = Field(None, ge=1)
    episode: int | None = Field(None, ge=1)
    parent_id: str | None = Field(None, max_length=40)


def _comment_out(c: dict) -> dict:
    c["id"] = str(c.pop("_id"))
    c["created_at"] = c["created_at"].isoformat()
    return c


@app.get("/api/movies/{movie_id}/comments")
async def list_comments(movie_id: int, limit: int = Query(50, ge=1, le=200)):
    cursor = db.get_db().comments.find({"movie_id": movie_id}).sort("created_at", -1).limit(limit)
    items = [_comment_out(c) async for c in cursor]
    return {"items": items, "total": await db.get_db().comments.count_documents({"movie_id": movie_id})}


@app.post("/api/movies/{movie_id}/comments", status_code=201)
async def add_comment(movie_id: int, body: CommentIn, user: dict | None = Depends(current_user)):
    await _movie_or_404(movie_id)
    doc = {"movie_id": movie_id, **body.model_dump(), "role": "user", "created_at": datetime.now(timezone.utc)}
    doc["name"], doc["content"] = doc["name"].strip(), doc["content"].strip()
    if user:  # đã đăng nhập thì dùng tên tài khoản
        doc["name"], doc["user_id"] = user["name"], str(user["_id"])
    r = await db.get_db().comments.insert_one(doc)
    doc["_id"] = r.inserted_id
    return _comment_out(doc)


app.include_router(history_router)  # trước account_router (xem history.py)
app.include_router(account_router)
app.include_router(reports_router)

# Phục vụ giao diện (đặt sau cùng để không đè lên /api). Mỗi kiểu đường dẫn có một trang HTML riêng.
if settings.frontend_dir and Path(settings.frontend_dir).is_dir():
    FRONT = Path(settings.frontend_dir)
    PAGES = {
        "phim.html": ["/phim/{slug}"],
        "xem.html": ["/xem/{rest:path}"],
        "tim-kiem.html": ["/tim-kiem"],
        "danh-muc.html": ["/phim-moi", "/phim-bo", "/phim-le", "/phim-3d", "/hoat-hinh", "/lich-chieu"],
        "tai-khoan.html": ["/tai-khoan", "/tai-khoan/{rest:path}", "/thong-bao"],
    }

    def _page(name: str):
        path = FRONT / name

        async def serve():
            return FileResponse(path, headers={"Cache-Control": "no-cache"})
        return serve

    for _name, _paths in PAGES.items():
        for _p in _paths:
            app.add_api_route(_p, _page(_name), methods=["GET"], include_in_schema=False)
    app.add_api_route("/", _page("index.html"), methods=["GET"], include_in_schema=False)
    app.mount("/", StaticFiles(directory=FRONT, html=True), name="frontend")
