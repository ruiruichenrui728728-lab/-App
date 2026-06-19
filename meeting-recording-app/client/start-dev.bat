@echo off
title Expo Development Server
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

REM 设置环境变量
set EXPO_NO_TELEMETRY=1
set HTTP_TIMEOUT=60000
set EXPO_NO_PROXY=1

REM 清除任何代理设置
set HTTPS_PROXY=
set HTTP_PROXY=
set https_proxy=
set http_proxy=

echo ========================================
echo Starting Expo Development Server
echo ========================================
echo.
echo If you see port prompt, press 'y'
echo Wait for Metro Bundler to start...
echo.

npx expo start --clear --offline
