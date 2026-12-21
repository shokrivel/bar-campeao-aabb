@echo off
cd /d "%~dp0"
echo Android SDK - https://developer.android.com/studio/terms
echo Continue somente se voce leu e aceita a licenca do Google.
choice /C SN /M "Instalar o Android Emulator para este projeto?"
if errorlevel 2 exit /b
setlocal
set "ps=powershell.exe"
if exist ".private\pwsh.txt" set /p ps=<".private\pwsh.txt"
if not exist "%ps%" set "ps=powershell.exe"
where pwsh.exe >nul 2>nul && set "ps=pwsh.exe"
"%ps%" -NoProfile -File "%~dp0Instalar-Emulador.ps1"
pause

