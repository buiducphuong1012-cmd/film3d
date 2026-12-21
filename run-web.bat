@echo off
REM Chay web Phim3D tren Windows khong can Docker
cd /d "%~dp0"
if not exist .env (
  echo Chua co .env. Copy .env.example thanh .env roi dien.
  pause
  exit /b 1
)
if not exist .venv python -m venv .venv
call .venv\Scripts\activate
pip install -q -r backend\requirements.txt
cd backend
if "%1"=="--seed" python seed.py
echo Mo trinh duyet: http://localhost:3000
uvicorn app.main:app --reload --port 3000
pause
