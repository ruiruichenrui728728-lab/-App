@echo off
chcp 65001 >nul
title 会议录音App - 一键启动

echo ============================================
echo   会议录音App - 一键启动
echo ============================================
echo.

cd /d "%~dp0"

REM 检查前端是否已运行
echo [1/2] 检查前端状态...
netstat -ano | findstr ":8081" >nul
if %errorlevel% equ 0 (
    echo ✅ 前端已在 8081 端口运行
) else (
    echo ⏳ 前端未运行，正在启动...
    start "会议录音-前端" cmd /k "cd /d %cd%\client && npx expo start --web"
    echo 等待前端启动...
    timeout /t 5 /nobreak >nul
)

REM 启动后端
echo.
echo [2/2] 启动后端服务...
cd /d "%~dp0server-python"

REM 安装依赖
echo 正在检查Python依赖...
python -m pip install -r requirements.txt -q 2>nul
if %errorlevel% neq 0 (
    echo 正在安装依赖（首次可能需要几分钟）...
    python -m pip install -r requirements.txt
)

echo.
echo 🚀 正在启动后端服务（端口 9091）...
start "会议录音-后端" cmd /k "cd /d %~dp0server-python && python main.py"

echo.
echo 等待后端启动...
timeout /t 3 /nobreak >nul

echo.
echo ============================================
echo   全部启动完成！
echo   前端: http://localhost:8081
echo   后端: http://localhost:9091
echo   API文档: http://localhost:9091/docs
echo ============================================
echo.
echo 按任意键在浏览器打开前端...
pause >nul
start http://localhost:8081
