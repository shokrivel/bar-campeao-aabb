@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 24 ou mais recente. & pause & exit /b 1)
node usb.cjs
pause
