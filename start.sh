#!/usr/bin/env bash
# Tự cài môi trường và chạy web Phim3D không cần Docker (Linux/macOS, Git Bash trên Windows).
#   ./start.sh           chạy web ở cổng PORT (mặc định 3000)
#   ./start.sh --seed    nạp phim mẫu trước khi chạy
#   ./start.sh --dev     tự tải lại khi sửa code
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

PY=${PYTHON:-python3}
command -v "$PY" >/dev/null 2>&1 || PY=python
"$PY" -c 'import sys; sys.exit(sys.version_info < (3, 10))' || { echo "Cần Python 3.10 trở lên."; exit 1; }
[ -f .env ] || { echo "Chưa có .env. Copy .env.example thành .env rồi điền."; exit 1; }

if [ ! -d .venv ]; then
  echo ">> Tạo môi trường ảo .venv"
  "$PY" -m venv .venv
fi
if [ -f .venv/bin/activate ]; then . .venv/bin/activate; else . .venv/Scripts/activate; fi

# Chỉ cài lại khi requirements.txt thay đổi
if ! cmp -s backend/requirements.txt .venv/.installed 2>/dev/null; then
  echo ">> Cài thư viện"
  python -m pip install -q --upgrade pip
  python -m pip install -q -r backend/requirements.txt
  cp backend/requirements.txt .venv/.installed
fi

cd backend
RELOAD=""
for a in "$@"; do
  case "$a" in
    --seed) python seed.py ;;
    --dev) RELOAD="--reload" ;;
  esac
done

PORT=${PORT:-$( (grep -hsE '^PORT=' "$ROOT/.env" || true) | tail -1 | cut -d= -f2 | tr -d '\r')}
PORT=${PORT:-3000}
echo ">> Web chạy ở http://localhost:$PORT"
exec uvicorn app.main:app --host 0.0.0.0 --port "$PORT" $RELOAD
