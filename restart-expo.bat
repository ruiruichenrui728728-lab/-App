@echo off
cd /d "e:\AIGC项目\meeting-recording-app-1\client"
set HTTPS_PROXY=
set HTTP_PROXY=
set http_proxy=
set https_proxy=
echo Starting Expo with cleared cache...
npx expo start --clear --no-dev --minify
