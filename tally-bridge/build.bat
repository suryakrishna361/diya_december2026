@echo off
echo Installing build dependencies...
pip install pyinstaller requests pystray Pillow

echo.
echo Building DIYATallyBridge.exe...
pyinstaller --onefile --windowed --name DIYATallyBridge ^
  --hidden-import pystray._win32 ^
  --hidden-import PIL._imaging ^
  main.py

echo.
echo =============================================
echo  Build complete!
echo  Find DIYATallyBridge.exe in the dist\ folder
echo.
echo  To distribute to wholesalers:
echo  - Upload dist\DIYATallyBridge.exe to the
echo    server (set bridge.exe.path in application.properties)
echo  - Wholesalers download the zip from DIYA
echo    Settings -> Tally -> Download Bridge Setup
echo =============================================
pause
