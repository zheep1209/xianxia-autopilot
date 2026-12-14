@echo off
cd /d "%~dp0"
echo Starting Xianxia Auto Console...
echo Browser will open at http://127.0.0.1:9876
start "" http://127.0.0.1:9876
node launcher.js
echo.
echo Console stopped.
pause
