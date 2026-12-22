"""Lịch sử xem của người đã đăng nhập: lưu vị trí xem từng tập để "xem tiếp".

Collection `history`: {user_id, movie_id, season, episode, position (giây), duration (giây), updated_at}
mỗi (user_id, movie_id, season, episode) một bản ghi.
Router này phải được include TRƯỚC router tài khoản, vì /api/me/{name} ở đó cũng khớp /api/me/history.
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from . import db
from .auth import require_user

router = APIRouter(prefix="/api/me/history")
KEEP = 200  # mỗi tài khoản giữ tối đa chừng này tập gần nhất


class ProgressIn(BaseModel):
    movie_id: int
    season: int = Field(ge=1, le=1000)
    episode: int = Field(ge=0, le=100000)
    position: float = Field(ge=0, le=24 * 3600)
    duration: float = Field(0, ge=0, le=24 * 3600)


async def _shown(movie_ids: list[int]) -> set[tuple]:
    """Các tập đang hiện trên web, dạng (movie_id, phần, tập). Tập admin tạm ẩn thì không có trong này."""
    cur = db.get_db().movies.find({"id": {"$in": movie_ids}}, {"id": 1, "seasons.number": 1, "seasons.episodes.number": 1,
                                                               "seasons.episodes.hidden": 1})
    return {(m["id"], s["number"], e["number"]) async for m in cur for s in m.get("seasons") or []
            for e in s.get("episodes") or [] if e.get("hidden") is not True}


def _out(h: dict) -> dict:
    return {"season": h["season"], "episode": h["episode"], "position": round(h.get("position", 0)),
            "duration": round(h.get("duration", 0)), "updated_at": h["updated_at"].isoformat()}


@router.put("")
async def save_progress(body: ProgressIn, user: dict = Depends(require_user)):
    from .main import visible_episode
    col = db.get_db().history
    if not await db.get_db().movies.find_one({"id": body.movie_id, **visible_episode(body.season, body.episode)}, {"_id": 1}):
        return {"ok": False}
    key = {"user_id": user["_id"], "movie_id": body.movie_id, "season": body.season, "episode": body.episode}
    await col.update_one(key, {"$set": {"position": body.position, "duration": body.duration,
                                        "updated_at": datetime.now(timezone.utc)}}, upsert=True)
    # Dọn bớt bản ghi cũ để collection không phình mãi
    old = await col.find({"user_id": user["_id"]}, {"_id": 1}).sort("updated_at", -1).skip(KEEP).to_list()
    if old:
        await col.delete_many({"_id": {"$in": [o["_id"] for o in old]}})
    return {"ok": True}


@router.get("")
async def recent(limit: int = Query(20, ge=1, le=100), user: dict = Depends(require_user)):
    """Phim xem gần nhất, mỗi phim một dòng (tập xem sau cùng), kèm thông tin phim để vẽ thẻ."""
    from .main import LIST_PROJECT, VISIBLE
    rows = await db.get_db().history.find({"user_id": user["_id"]}).sort("updated_at", -1).to_list()  # tối đa KEEP dòng
    shown = await _shown(list({h["movie_id"] for h in rows}))
    last: dict[int, dict] = {}  # movie_id -> tập đang hiện được xem sau cùng, phim xem gần nhất đứng đầu
    for h in rows:
        if (h["movie_id"], h["season"], h["episode"]) in shown:
            last.setdefault(h["movie_id"], h)
    ids = list(last)
    mc = await db.get_db().movies.aggregate([{"$match": {"id": {"$in": ids}, **VISIBLE}}, {"$project": LIST_PROJECT}])
    movies = {m["id"]: m for m in await mc.to_list()}
    return {"items": [{**movies[i], "last": _out(last[i])} for i in ids if i in movies][:limit]}


@router.get("/{movie_id}")
async def movie_progress(movie_id: int, user: dict = Depends(require_user)):
    """Vị trí đã xem của mọi tập đang hiện trong 1 phim, tập xem gần nhất đứng đầu."""
    shown = await _shown([movie_id])
    items = [_out(h) async for h in db.get_db().history.find({"user_id": user["_id"], "movie_id": movie_id}).sort("updated_at", -1)
             if (movie_id, h["season"], h["episode"]) in shown]
    return {"items": items}


@router.delete("/{movie_id}")
async def forget(movie_id: int, user: dict = Depends(require_user)):
    await db.get_db().history.delete_many({"user_id": user["_id"], "movie_id": movie_id})
    return {"ok": True}
