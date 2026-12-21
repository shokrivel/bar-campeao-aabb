@echo off
cd /d "%~dp0"
if not exist ".private\test.key" (
 echo Use a pasta original do projeto neste PC. O ZIP nao inclui a chave privada.
 pause
 exit /b 1
)
node wifi.cjs
pause
