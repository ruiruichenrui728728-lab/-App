@echo off
title Expo Development Server - No Network Check
cd /d "e:\AIGC项目\meeting-recording-app-1\client"

REM 禁用所有网络相关功能
set EXPO_NO_TELEMETRY=1
set EXPO_NO_UPDATE_CHECK=1
set EXPO_NO_PROGRESS=1
set EXPO_NO_INTERACTION=1
set EXPO_DOCTOR_NO_COLOR=1
set HTTP_TIMEOUT=30000
set NO_COLOR=1

REM 清除代理
set HTTPS_PROXY=
set HTTP_PROXY=
set https_proxy=
set http_proxy=
set ALL_PROXY=
set all_proxy=

REM 增加内存限制
set NODE_OPTIONS=--max-old-space-size=8192

echo ========================================
echo Starting Expo (Network Checks Disabled)
echo ========================================
echo.

REM 使用 --dev-client 或直接启动
npx expo start --clear --no-dev --minify
