@echo off
title NPM Start - Expo Client
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

echo ========================================
echo Installing dependencies with npm...
echo This may take 5-15 minutes
echo ========================================
echo.

npm install

if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo Dependencies installed!
    echo Starting Expo...
    echo ========================================
    echo.
    npm start
) else (
    echo.
    echo ========================================
    echo Installation failed!
    echo ========================================
    pause
)
