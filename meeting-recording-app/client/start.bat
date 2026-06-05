@echo off
title Expo Development Server
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

REM 设置环境变量
set EXPO_NO_TELEMETRY=1
set EXPO_NO_PROGRESS=1
set EXPO_OFFLINE=1

echo ========================================
echo Starting Expo (Offline Mode)
echo ========================================
echo.

npx expo start --clear
