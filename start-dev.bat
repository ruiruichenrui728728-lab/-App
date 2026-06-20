@echo off
cd /d "%~dp0"

echo ============================================
echo   Meeting Recording App - Dev Start
echo ============================================

:: Kill old processes
echo [1/4] Killing old processes...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":9091" ^| findstr "LISTENING" 2^>nul') do taskkill /F /PID %%P >nul 2>&1
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":5000" ^| findstr "LISTENING" 2^>nul') do taskkill /F /PID %%P >nul 2>&1
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":5001" ^| findstr "LISTENING" 2^>nul') do taskkill /F /PID %%P >nul 2>&1
echo Done.

:: Clean Metro cache
echo [2/4] Cleaning Metro cache...
if exist "%~dp0client\.expo" rd /s /q "%~dp0client\.expo" >nul 2>&1
if exist "%~dp0client\node_modules\.cache" rd /s /q "%~dp0client\node_modules\.cache" >nul 2>&1
echo Done.

:: Start Python backend
echo [3/4] Starting Python backend (port 9091)...
start "Backend-9091" cmd /k "cd /d "%~dp0server-python" && title Python Backend :9091 && python main.py"
echo Done.

:: Wait for backend
set /a TRY=0
:wait_backend
timeout /t 2 /nobreak >nul
set /a TRY=%TRY%+1
curl -s http://localhost:9091/api/v1/health >nul 2>&1
if %errorlevel% equ 0 goto backend_ok
if %TRY% lss 10 goto wait_backend
echo WARNING: Backend may not be ready, continuing anyway...

:backend_ok
echo Backend is ready.

:: Start Expo frontend
echo [4/4] Starting Expo frontend (port 5000)...
start "Expo-5000" cmd /k "cd /d "%~dp0client" && title Expo Frontend :5000 && set EXPO_OFFLINE=true && set EXPO_NO_DEPENDENCY_VALIDATION=true && set EXPO_NO_TELEMETRY=1 && npx expo start --web --port 5000"
echo Done.

echo.
echo ============================================
echo   All services started!
echo   Backend API : http://localhost:9091/docs
echo   Frontend    : http://localhost:5000
echo.
echo   WAIT 2-3 minutes for Metro Bundler to compile
echo   then open http://localhost:5000
echo ============================================
echo.
echo You can close this window now.
pause
