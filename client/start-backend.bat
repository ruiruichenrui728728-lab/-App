@echo off
cd /d "%~dp0..\server-python"
echo Installing Python dependencies...
python -m pip install fastapi uvicorn[standard] sqlalchemy pydantic pydantic-settings python-jose[cryptography] passlib[bcrypt] python-multipart aiofiles httpx python-dotenv sse-starlette
echo.
echo Starting backend...
python main.py
pause
