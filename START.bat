@echo off
title DIYA Application

echo ============================================
echo         DIYA Application Launcher
echo ============================================
echo.

REM Check if Docker is installed and running
docker --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Docker Desktop is not installed.
    echo.
    echo Please do the following steps:
    echo   1. Go to: https://www.docker.com/products/docker-desktop
    echo   2. Download and install Docker Desktop
    echo   3. Restart your computer
    echo   4. Run this file again
    echo.
    pause
    exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
    echo ERROR: Docker Desktop is installed but not running.
    echo.
    echo Please open Docker Desktop from the Start menu,
    echo wait for it to fully start (whale icon in taskbar),
    echo then run this file again.
    echo.
    pause
    exit /b 1
)

echo Docker is ready!
echo.
echo Starting DIYA Application...
echo (First time setup takes 5-10 minutes to download everything)
echo (After that, it starts in under 1 minute)
echo.
echo Once started, open your browser and go to:
echo.
echo     http://localhost:5000
echo.
echo Press Ctrl+C to stop the application.
echo ============================================
echo.

docker compose -f docker-compose.local.yml up --build

echo.
echo Application stopped.
pause
