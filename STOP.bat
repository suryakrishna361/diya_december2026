@echo off
title DIYA - Stopping

echo Stopping DIYA Application...
docker compose -f docker-compose.local.yml down
echo.
echo DIYA has been stopped. Your data is saved.
echo Run START.bat to start it again.
echo.
pause
