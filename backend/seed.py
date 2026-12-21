"""Nạp phim mẫu vào MongoDB để thử giao diện.

    python seed.py            # thêm/cập nhật 22 phim mẫu
    python seed.py --remove   # xoá toàn bộ phim mẫu (chỉ phim có source.name = "sample")
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from pymongo import MongoClient, ReturnDocument

from app.config import settings
from app.text import search_text

HERE = Path(__file__).parent


def main():
    db = MongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=8000, tz_aware=True)[settings.mongodb_db]
    if "--remove" in sys.argv:
        r = db.movies.delete_many({"source.name": "sample"})
        print(f"Đã xoá {r.deleted_count} phim mẫu.")
        return
    movies = json.loads((HERE / "sample_movies.json").read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)
    for m in movies:
        old = db.movies.find_one({"slug": m["slug"]}, {"id": 1, "source": 1})
        if old and old.get("source", {}).get("name") != "sample":
            print(f"  Bỏ qua '{m['title']}': đã có phim thật cùng slug.")
            continue
        # Giữ id cũ nếu phim mẫu đã có, không thì lấy id mới từ bộ đếm chung với crawler
        m["id"] = old["id"] if old else db.counters.find_one_and_update(
            {"_id": "movies"}, {"$inc": {"seq": 1}}, upsert=True, return_document=ReturnDocument.AFTER)["seq"]
        m["search_text"] = search_text(m)
        m["source"] = {"name": "sample"}
        m["updated_at"] = now
        db.movies.update_one({"slug": m["slug"]}, {"$set": m, "$setOnInsert": {"created_at": now}}, upsert=True)
    print(f"Đã nạp {len(movies)} phim mẫu vào database '{settings.mongodb_db}'.")


if __name__ == "__main__":
    main()
