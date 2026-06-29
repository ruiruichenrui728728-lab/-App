@echo off
cd /d "e:\AIGC项目\meeting-recording-app-1"

echo === Staging files ===
git add "client/app/(tabs)/_layout.tsx" "client/screens/home/index.tsx" "client/assets/images/mascot-hero.jpg" "client/.expo/devices.json" "client/.expo/types/router.d.ts"

echo === Committing ===
git commit -m "feat: homepage UI redesign - sidebar nav, compact dual-column, daily quote, mascot"

echo === Pushing ===
git push

echo === Done ===
pause
