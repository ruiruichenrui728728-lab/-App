@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo   会议记录应用 - 一键启动
echo ============================================
echo.

:: 检查 node_modules
if not exist "node_modules\" (
    echo [1/3] 检测到首次运行，正在安装依赖...
    call npm install --legacy-peer-deps --ignore-scripts
    echo.
) else (
    echo [1/3] 依赖已安装，跳过安装步骤。
)

echo [2/3] 启动 Expo Web 服务器 (端口 8085)...
echo.

:: 启动 Expo
call npx expo start --web --port 8085 --clear

pause
