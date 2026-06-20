@echo off
cd /d "%~dp0"

echo ============================================
echo   会议录音应用 - 开发环境启动
echo ============================================
echo.

:: 关闭旧进程
echo [1/3] 关闭旧进程...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":9091" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5000" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5001" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
echo 旧进程已清理

:: 启动 Python 后端
echo [2/3] 启动 Python FastAPI 后端 (端口 9091)...
start "Python-Backend" cmd /k "cd /d "%~dp0server-python" && python main.py"

:: 等待后端启动
echo 等待后端启动中...
timeout /t 4 /nobreak >nul

:: 启动 Expo 前端 (离线模式，避免网络错误)
echo [3/3] 启动 Expo 前端 (端口 5000, 离线模式)...
start "Expo-Frontend" cmd /k "cd /d "%~dp0client" && set EXPO_OFFLINE=true && set EXPO_NO_DEPENDENCY_VALIDATION=true && set EXPO_PUBLIC_BACKEND_BASE_URL=http://localhost:9091 && npx expo start --web --clear --port 5000"

echo.
echo ============================================
echo   启动完成！
echo   后端 API:  http://localhost:9091/docs
echo   前端页面:  http://localhost:5000
echo ============================================
echo.
echo 按任意键关闭此窗口...
pause >nul
