@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 24 ou superior. & pause & exit /b)
start "" "http://127.0.0.1:3877"
node server.cjs
pause

