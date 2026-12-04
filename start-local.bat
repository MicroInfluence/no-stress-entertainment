@echo off
title No Stress Entertainment — Local Full-Stack Server
echo ============================================================
echo   NO STRESS ENTERTAINMENT — LOCAL FULL-STACK APP
echo ============================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed!
  echo Please install Node.js 22 LTS or newer from https://nodejs.org/
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo Detected Node.js %NODE_VER% (Requires v22.5+ for built-in SQLite)
echo.

if not exist ".env.local" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env.local" >nul
    echo Created .env.local from .env.example ^(Local Sandbox Mode ready^).
  )
)

if not exist "node_modules" (
  echo Installing local npm packages ^(first-time setup^)...
  call npm install
  echo.
)

echo ============================================================
echo   On this computer:   http://localhost:3000
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
  echo   On Home Wi-Fi:      http://%%a:3000
)
echo   ^(Remove any extra space after http:// if shown above^)
echo ============================================================
echo.

start "" "http://localhost:3000"
call npx next dev --hostname 0.0.0.0 --port 3000
pause
