@echo off
title VendorTrack One-Click Windows Server Setup
setlocal
set "WIN_DIR=%~dp0deploy\windows"
if not exist "%WIN_DIR%\setup-vendortrack.ps1" (
  echo [ERROR] Could not find deploy\windows\setup-vendortrack.ps1
  pause
  exit /b 1
)

:: Request Administrator privileges automatically if needed (for Firewall + Task Scheduler)
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Requesting Administrator permission for Windows Firewall & Auto-Backup setup...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b 0
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\setup-vendortrack.ps1"
echo.
pause
