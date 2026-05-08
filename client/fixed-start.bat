@echo off
title Expo Development Server - Fixed Mode
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

REM 设置环境变量
set EXPO_NO_TELEMETRY=1
set EXPO_NO_PROGRESS=1
set EXPO_NO_DEPENDENCY_CHECK=1
set NODE_OPTIONS=--max-old-space-size=8192

REM 清除代理设置
set HTTPS_PROXY=
set HTTP_PROXY=

echo ========================================
echo Starting Expo with Fixed Settings
echo ========================================
echo.

REM 直接使用 expo 命令
npx expo start --clear --offline --max-workers 2
