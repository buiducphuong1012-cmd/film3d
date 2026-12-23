"""Cấu hình web phim. Đọc file .env ở thư mục gốc repo (biến môi trường của hệ thống được ưu tiên hơn)."""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND = Path(__file__).resolve().parents[1]
ROOT = BACKEND.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", env_file_encoding="utf-8", extra="ignore")

    mongodb_uri: str
    mongodb_db: str = "film3d"
    port: int = 3000
    # Danh sách domain được gọi API, cách nhau bởi dấu phẩy. "*" = cho phép tất cả.
    cors_origins: str = "*"
    # Thư mục giao diện. Để trống nếu chỉ chạy API (giao diện đặt ở chỗ khác).
    frontend_dir: str = str(ROOT / "frontend")
    # Bản React đã build (npm run build trong frontend-react/). Chưa build thì mọi trang dùng bản cũ.
    react_dir: str = str(ROOT / "frontend-react" / "dist")
    # Trang nào dùng bản React, cách nhau bởi dấu phẩy. Để trống = tất cả dùng bản cũ. Tên trang: xem main.py.
    react_pages: str = ""
    # Khoá ký phiên đăng nhập (chuỗi ngẫu nhiên dài). Đổi khoá = mọi người phải đăng nhập lại.
    auth_secret: str = ""
    session_days: int = 30
    # Đặt true khi web chạy qua HTTPS để cookie phiên chỉ gửi qua HTTPS
    cookie_secure: bool = False


settings = Settings()
