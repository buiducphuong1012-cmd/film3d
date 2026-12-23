"""API cho web phim Phim3D.

Chạy:  uvicorn app.main:app --reload --port 3000   (trong thư mục backend)
Trang web được phục vụ ở http://localhost:3000, API ở /api/...
"""
import asyncio
import json
import logging
import re
from contextlib import asynccontextmanager
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import Literal, get_args
from urllib.parse import urlencode

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.encoders import jsonable_encoder
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.datastructures import MutableHeaders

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


class NoIndexMiddleware:
    """Web nội bộ: báo công cụ tìm kiếm không đưa bất kỳ trang, ảnh hay API nào vào kết quả.

    Đừng thêm robots.txt có "Disallow": khi đó Google không đọc được header này và vẫn có thể hiện URL.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        async def send_noindex(message):
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)["X-Robots-Tag"] = "noindex, nofollow"
            await send(message)

        await self.app(scope, receive, send_noindex if scope["type"] == "http" else send)


app.add_middleware(NoIndexMiddleware)  # thêm sau cùng để bọc ngoài CORS, phủ cả phản hồi preflight

log = logging.getLogger("uvicorn.error")

MovieType = Literal["bo", "le", "3d", "hh"]

# Số tập đang hiện của từng phần, không đếm tập admin tạm ẩn (hidden = true)
_SHOWN_COUNTS = {"$map": {"input": {"$ifNull": ["$seasons", []]}, "as": "s", "in": {"$size": {
    "$filter": {"input": {"$ifNull": ["$$s.episodes", []]}, "as": "e", "cond": {"$ne": ["$$e.hidden", True]}}}}}}
# Trường trả về cho danh sách (không kèm toàn bộ tập để nhẹ)
LIST_PROJECT = {
    "_id": 0, "id": 1, "slug": 1, "title": 1, "origin_title": 1, "type": 1, "year": 1, "genres": 1,
    "quality": 1, "rating": 1, "description": 1, "poster_url": 1, "banner_url": 1, "status": 1,
    "views": 1, "likes": 1, "schedule_days": 1, "updated_at": 1, "next_season": 1, "style": 1,
    "season_count": {"$size": {"$filter": {"input": _SHOWN_COUNTS, "as": "n", "cond": {"$gt": ["$$n", 0]}}}},
    "episode_total": {"$sum": _SHOWN_COUNTS},
}
# Phim chỉ hiện trên web khi đã có ít nhất 1 tập tải xong và không bị ẩn. Crawler chỉ ghi tập vào phim sau khi
# tải + đẩy lên HF xong, nên phim vừa tạo hoặc đang crawl tập đầu tiên sẽ chưa hiện.
# Phim đang tạm ẩn (trang admin đặt hidden = true) cũng không hiện ở bất kỳ đâu.
_SHOWN = {"hidden": {"$ne": True}}
VISIBLE = {**_SHOWN, "seasons": {"$elemMatch": {"episodes": {"$elemMatch": _SHOWN}}}}


def visible_episode(season: int, episode: int) -> dict:
    """Như VISIBLE, nhưng đòi đúng tập này đang hiện."""
    return {**_SHOWN, "seasons": {"$elemMatch": {"number": season, "episodes": {"$elemMatch": {"number": episode, **_SHOWN}}}}}


SORTS = {"new": {"updated_at": -1, "id": -1}, "top": {"rating": -1, "updated_at": -1, "id": -1}, "views": {"views": -1, "id": -1}}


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
    for s in doc.get("seasons", []):
        s["episodes"] = [e for e in s.get("episodes") or [] if e.get("hidden") is not True]
    doc["seasons"] = [s for s in doc.get("seasons", []) if s["episodes"]]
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
    r = await db.get_db().movies.update_one({"id": movie_id, **VISIBLE}, {"$inc": {"views": 1}})
    if not r.matched_count:
        raise HTTPException(404, "Không tìm thấy phim")
    # Đếm thêm theo ngày (giờ Việt Nam) cho dashboard của trang admin
    await db.get_db().view_stats.update_one({"movie_id": movie_id, "date": datetime.now(VN).strftime("%Y-%m-%d")},
                                            {"$inc": {"views": 1}}, upsert=True)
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
    if not await db.get_db().movies.find_one({"id": movie_id, **VISIBLE}, {"_id": 1}):
        raise HTTPException(404, "Không tìm thấy phim")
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

# ---------- Dữ liệu nhúng sẵn vào trang ----------
# Trang HTML trả về kèm luôn dữ liệu phim để JS vẽ ngay, không phải hiện khung chờ rồi mới gọi API.
# Chỉ nhúng dữ liệu công khai, KHÔNG nhúng gì của người dùng (tài khoản, lịch sử xem...).
# Khoá trong boot phải khớp với listKey/movieKey/dayKey trong core.js; lệch khoá thì JS tự gọi API như thường.
BOOT_MARK = "<!--P3_BOOT-->"
BOOT_TIMEOUT = 2.5  # giây; DB chậm hơn thì trả trang trước, JS tự gọi API sau
VN = timezone(timedelta(hours=7))
CATEGORY_TYPES = {"/phim-moi": None, "/xem-nhieu": None, "/phim-bo": "bo", "/phim-le": "le", "/phim-3d": "3d", "/hoat-hinh": "hh"}


async def _boot_list(boot: dict, **opts):
    opts = {k: v for k, v in opts.items() if v}
    args = {"type": None, "q": None, "genre": None, "sort": "new", "page": 1, "limit": 24, **opts}
    boot["list:" + urlencode(sorted(opts.items()))] = await list_movies(**args)


async def _boot_movie(boot: dict, slug: str) -> dict | None:
    try:
        movie = await get_movie_by_slug(slug)
    except HTTPException:
        movie = None  # JS hiện "Không tìm thấy phim"
    boot[f"movie:{slug}"] = movie
    return movie


async def _boot_day(boot: dict, day: int):
    boot[f"day:{day}"] = await schedule(day)


async def _fill_boot(boot: dict, name: str, request: Request):
    path, query = request.url.path.rstrip("/"), request.query_params
    page = query.get("trang", "1")
    page = min(int(page), 10_000) if re.fullmatch(r"[1-9][0-9]{0,8}", page) else 1
    if name == "index.html" and name in REACT_ON:  # khớp với loadHome trong frontend-react/src/pages/HomePage.tsx
        await asyncio.gather(
            _boot_list(boot, sort="top", limit=4), _boot_list(boot, sort="views", limit=10), _boot_list(boot, sort="new", limit=10),
            *(_boot_list(boot, type=t, sort="new", limit=10) for t in get_args(MovieType)),
            _boot_day(boot, datetime.now(VN).weekday()))
    elif name == "index.html":
        await asyncio.gather(_boot_list(boot, limit=200), _boot_day(boot, datetime.now(VN).weekday()))
    elif name == "phim.html":
        movie = await _boot_movie(boot, request.path_params["slug"])
        if movie:
            await _boot_list(boot, type=movie["type"], limit=7)
    elif name == "xem.html":
        await _boot_movie(boot, request.path_params["rest"].split("/")[0])
    elif name == "danh-muc.html" and path == "/lich-chieu":
        await asyncio.gather(*(_boot_day(boot, d) for d in range(7)))
    elif name == "danh-muc.html":
        await _boot_list(boot, type=CATEGORY_TYPES[path], sort="views" if path == "/xem-nhieu" else "new", limit=24, page=page)
    elif name == "tim-kiem.html":
        q, kind = query.get("q", "").strip()[:100], query.get("loai", "")
        if q and (not kind or kind in get_args(MovieType)):
            await _boot_list(boot, q=q, type=kind, limit=24, page=page)


async def _boot_script(name: str, request: Request) -> str:
    boot: dict = {}
    try:
        await asyncio.wait_for(_fill_boot(boot, name, request), BOOT_TIMEOUT)
    except Exception as e:  # DB lỗi/chậm: vẫn trả trang với phần đã lấy được
        log.warning("Không nhúng đủ dữ liệu cho %s: %r", name, e)
    if not boot:
        return ""
    try:
        data = json.dumps(jsonable_encoder(boot), ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    except ValueError as e:
        log.warning("Dữ liệu nhúng cho %s không hợp lệ: %r", name, e)
        return ""
    # Tên/mô tả phim có thể chứa "</script>" hay "<!--": đổi sang mã \u để không thoát được ra khỏi thẻ script
    data = data.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    return f'<script id="p3-boot" type="application/json">{data}</script>'


# Phục vụ giao diện (đặt sau cùng để không đè lên /api). Mỗi kiểu đường dẫn có một trang HTML riêng.
if settings.frontend_dir and Path(settings.frontend_dir).is_dir():
    FRONT = Path(settings.frontend_dir)
    PAGES = {
        "phim.html": ["/phim/{slug}"],
        "xem.html": ["/xem/{rest:path}"],
        "tim-kiem.html": ["/tim-kiem"],
        "danh-muc.html": ["/phim-moi", "/xem-nhieu", "/phim-bo", "/phim-le", "/phim-3d", "/hoat-hinh", "/lich-chieu"],
        "tai-khoan.html": ["/tai-khoan", "/tai-khoan/{rest:path}", "/thong-bao"],
    }

    # Đang chuyển dần sang React: trang có tên trong REACT_PAGES dùng bản React, còn lại dùng bản cũ.
    # "tat-ca" = tất cả các trang.
    REACT_NAMES = {"trang-chu": "index.html", "danh-muc": "danh-muc.html", "tim-kiem": "tim-kiem.html",
                   "tai-khoan": "tai-khoan.html", "phim": "phim.html", "xem": "xem.html"}
    REACT = Path(settings.react_dir)
    _want = {n.strip().lower() for n in settings.react_pages.split(",")} - {""}
    if "tat-ca" in _want:
        _want = set(REACT_NAMES)
    if _want - REACT_NAMES.keys():
        log.warning("REACT_PAGES: không có trang tên %s", ", ".join(sorted(_want - REACT_NAMES.keys())))
    if _want and not (REACT / "index.html").is_file():
        log.warning("REACT_PAGES: chưa build frontend-react, tất cả trang dùng bản cũ")
        _want = set()
    REACT_ON = {REACT_NAMES[n] for n in _want & REACT_NAMES.keys()}

    class _HashedFiles(StaticFiles):
        """File React có mã băm trong tên, nội dung đổi thì tên đổi, nên trình duyệt được giữ lâu dài."""

        def file_response(self, *args, **kwargs):
            r = super().file_response(*args, **kwargs)
            r.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            return r

    if REACT_ON:
        app.mount("/app", _HashedFiles(directory=REACT / "app"), name="react")

    def _page(name: str):
        path = REACT / "index.html" if name in REACT_ON else FRONT / name

        async def serve(request: Request):
            html = path.read_text(encoding="utf-8").replace(BOOT_MARK, await _boot_script(name, request), 1)
            return HTMLResponse(html, headers={"Cache-Control": "no-cache"})
        return serve

    for _name, _paths in PAGES.items():
        for _p in _paths:
            app.add_api_route(_p, _page(_name), methods=["GET"], include_in_schema=False)
    app.add_api_route("/", _page("index.html"), methods=["GET"], include_in_schema=False)
    app.mount("/", StaticFiles(directory=FRONT, html=True), name="frontend")
