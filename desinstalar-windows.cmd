@echo off
rem PiP Lyrics: quita la extension (doble clic).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" -Uninstall
echo.
pause
