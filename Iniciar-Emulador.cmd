@echo off
cd /d "%~dp0"
setlocal
set "ps=powershell.exe"
if exist ".private\pwsh.txt" set /p ps=<".private\pwsh.txt"
if not exist "%ps%" set "ps=powershell.exe"
where pwsh.exe >nul 2>nul && set "ps=pwsh.exe"
"%ps%" -NoProfile -File "%~dp0Iniciar-Emulador.ps1"
if errorlevel 1 pause

