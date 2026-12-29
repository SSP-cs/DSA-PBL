@echo off
title Food Rescue Network - Standalone Launcher
cd /d "%~dp0"

echo ========================================
echo  Food Rescue Network (Standalone Folder)
echo ========================================
echo  1. Open Offline Web App (web\index.html)
echo  2. Compile & Run C Program (requires gcc)
echo  3. Open Poster (docs\POSTER.html)
echo  4. Open Report (docs\REPORT_EL.html)
echo  0. Exit
echo.
set /p choice=Choose an option: 

if "%choice%"=="1" start "" "%~dp0web\index.html"
if "%choice%"=="2" (
  where gcc >nul 2>&1
  if errorlevel 1 (
    echo gcc not found on PATH. Install MinGW/GCC and try again.
    pause
  ) else (
    gcc -std=c99 -Wall -Wextra -O2 main.c min_heap.c quadtree.c graph.c city.c matching.c -lm -o food_rescue.exe && food_rescue.exe
    pause
  )
)
if "%choice%"=="3" start "" "%~dp0docs\POSTER.html"
if "%choice%"=="4" start "" "%~dp0docs\REPORT_EL.html"
