@echo off
title Food Rescue Network - Stopper

echo Stopping Food Rescue Network server on port 5173...

for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173" ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)

taskkill /FI "WINDOWTITLE eq FoodRescueDevServer*" /T /F >nul 2>&1

echo Server stopped.
timeout /t 2 /nobreak >nul
