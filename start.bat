@echo off
rem Double-click to play: starts the server and the web app, then opens the browser.
setlocal
cd /d "%~dp0"
if "%~1"=="open" goto open
title Sushi Racer

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install version 22.12 or newer, then try again.
  goto failed
)

curl -sf -o nul http://localhost:5173/api/stats/live
if not errorlevel 1 (
  echo Sushi Racer is already running.
  start "" http://localhost:5173
  exit /b 0
)

rem First time only: packages, settings and database
if not exist node_modules (
  call npm install
  if errorlevel 1 goto failed
)
if not exist apps\server\.env copy apps\server\.env.example apps\server\.env >nul
if not exist apps\server\prisma\sushi.db (
  call npm run db:deploy
  if errorlevel 1 goto failed
)

echo Starting Sushi Racer. Close this window to stop it.
start "" /b cmd /c ""%~f0" open"
call npm run dev

:failed
echo.
echo Sushi Racer has stopped. Any error is shown above.
pause
exit /b 1

rem Opens the browser once the game answers (gives up after about a minute)
:open
for /l %%i in (1,1,60) do (
  curl -sf -o nul http://localhost:5173/api/stats/live && (
    start "" http://localhost:5173
    exit /b 0
  )
  ping -n 2 127.0.0.1 >nul
)
exit /b 1
