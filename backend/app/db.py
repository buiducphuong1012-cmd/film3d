from pymongo import ASCENDING, DESCENDING, AsyncMongoClient

from .config import settings

client: AsyncMongoClient | None = None


def get_db():
    return client[settings.mongodb_db]


async def connect():
    global client
    client = AsyncMongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=8000, tz_aware=True)
    db = get_db()
    await db.command("ping")
    await db.movies.create_index("id", unique=True)
    await db.movies.create_index("slug", unique=True)
    await db.movies.create_index([("type", ASCENDING), ("updated_at", DESCENDING)])
    await db.movies.create_index("search_text")
    await db.movies.create_index("schedule_days")
    await db.comments.create_index([("movie_id", ASCENDING), ("created_at", DESCENDING)])
    await db.users.create_index("email", unique=True)
    await db.notifications.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
    await db.history.create_index([("user_id", ASCENDING), ("movie_id", ASCENDING), ("season", ASCENDING),
                                   ("episode", ASCENDING)], unique=True)
    await db.history.create_index([("user_id", ASCENDING), ("updated_at", DESCENDING)])
    await db.view_stats.create_index([("movie_id", ASCENDING), ("date", ASCENDING)], unique=True)
    await db.view_stats.create_index("date")
    await db.reports.create_index([("status", ASCENDING), ("created_at", DESCENDING)])
    await db.reports.create_index([("movie_id", ASCENDING), ("created_at", DESCENDING)])
    await db.reports.create_index([("ip", ASCENDING), ("created_at", DESCENDING)])
    await db.reports.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])


async def close():
    if client is not None:
        await client.close()
