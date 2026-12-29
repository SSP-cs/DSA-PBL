@echo off
title Food Rescue Network - Starter
cd /d "%~dp0"

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
)

echo Starting Food Rescue Network dev server on http://localhost:5173 ...
start "FoodRescueDevServer" cmd /c "npm run dev"

timeout /t 3 /nobreak >nul
start "" "http://localhost:5173/"
echo Server started! Run stop.bat to stop it.
