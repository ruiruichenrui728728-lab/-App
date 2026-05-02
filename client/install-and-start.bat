@echo off
title Installing Dependencies...
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

echo ========================================
echo Installing Dependencies with pnpm
echo This may take several minutes...
echo ========================================
echo.

REM 设置镜像
set npm_config_registry=https://registry.npmmirror.com

REM 使用 pnpm 安装
pnpm install

if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo Dependencies installed successfully!
    echo ========================================
    echo.
    echo Starting Expo Development Server...
    echo.
    pause
    call npx expo start --clear
) else (
    echo.
    echo ========================================
    echo Installation failed!
    echo ========================================
    pause
)
