@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0CONFIGURER_ECOLE.ps1"
if errorlevel 1 (
  echo.
  echo Configuration interrompue ou en echec.
)
pause
