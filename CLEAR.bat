@echo off
title DIYA - Clear Everything

echo ============================================
echo         DIYA Clean Reset
echo ============================================
echo.
echo This will:
echo   - Stop and remove all DIYA containers
echo   - Delete the database (all data will be lost)
echo   - Remove built images (forces fresh rebuild)
echo.
echo After this, run START.bat for a clean start.
echo ============================================
echo.

set /p CONFIRM=Are you sure? Type YES to continue:
if /i not "%CONFIRM%"=="YES" (
    echo Cancelled. Nothing was changed.
    pause
    exit /b 0
)

echo.
echo [1/3] Stopping and removing containers...
docker compose -f docker-compose.local.yml down --volumes --remove-orphans
echo Done.
echo.

echo [2/3] Removing built images...
docker compose -f docker-compose.local.yml down --rmi local 2>nul
echo Done.
echo.

echo [3/3] Pruning leftover build cache...
docker builder prune -f >nul 2>&1
echo Done.
echo.

echo ============================================
echo  Everything cleared.
echo  Run START.bat to rebuild from scratch.
echo ============================================
echo.
pause
