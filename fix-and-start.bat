@echo off
chcp 65001 >nul
title 会议录音App - 修复并启动

echo ============================================
echo   修复依赖并启动
echo ============================================
echo.

cd /d "%~dp0"

echo [1/3] 安装根目录依赖 (pnpm workspace)...
call pnpm install
echo.

echo [2/3] 安装客户端依赖...
cd client
call pnpm install
echo.

echo [3/3] 启动前端...
echo 正在启动 Expo Web，请等待编译完成...
npx expo start --web --clear

pause
