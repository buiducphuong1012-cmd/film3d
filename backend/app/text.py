import re
import unicodedata


def no_accent(s: str) -> str:
    """'Đảo Rồng Lửa' -> 'dao rong lua' để tìm kiếm không dấu."""
    s = unicodedata.normalize("NFD", s or "").replace("đ", "d").replace("Đ", "D")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).strip().lower()


def search_text(doc: dict) -> str:
    parts = [doc.get("title", ""), doc.get("origin_title", ""), " ".join(doc.get("genres", []))]
    return no_accent(" ".join(parts))
