@echo off
REM One-command demo runner for Windows: API on :8000, Next.js on :3000
start "BPX API" cmd /k "python -m uvicorn backend.app:app --port 8000 --reload"
cd frontend
npm run dev
