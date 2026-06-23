@echo off
title Expo Dev Server
cd /d "c:\Users\chenr\CodeBuddy\20260623121944\meeting-recording-app\client"

set EXPO_NO_TELEMETRY=1
set EXPO_NO_PROGRESS=1
set HTTPS_PROXY=
set HTTP_PROXY=
set https_proxy=
set http_proxy=
set NODE_OPTIONS=--max-old-space-size=8192

echo Starting Expo...
npx expo start --clear --offline --max-workers 2
pause
