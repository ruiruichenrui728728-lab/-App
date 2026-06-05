@echo off
title Expo Development Server - Offline Mode
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

REM 设置离线模式和环境变量
set EXPO_NO_TELEMETRY=1
set EXPO_NO_PROGRESS=1
set HTTP_TIMEOUT=120000
set NODE_OPTIONS=--max-old-space-size=8192

REM 清除代理设置
set HTTPS_PROXY=
set HTTP_PROXY=
set https_proxy=
set http_proxy=

echo ========================================
echo Starting Expo in Offline Mode
echo ========================================
echo.

npx expo start --clear --offline --max-workers 2
