@echo off
title Yarn Start - Expo with Yarn
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

REM 检查 yarn 是否安装
where yarn >nul 2>&1
if %errorlevel% neq 0 (
    echo Yarn is not installed. Installing yarn globally...
    npm install -g yarn
)

echo ========================================
echo Starting with Yarn (Recommended for Expo)
echo ========================================
echo.

REM 先清理
rmdir /s /q node_modules 2>nul
rmdir /s /q .expo 2>nul

REM 使用 yarn 安装
echo Installing dependencies with yarn...
yarn install

if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo Starting Expo with yarn...
    echo ========================================
    echo.
    yarn start
) else (
    echo.
    echo Installation failed!
    pause
)
