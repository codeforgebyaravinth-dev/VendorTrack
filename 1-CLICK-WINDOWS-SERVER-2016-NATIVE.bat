@echo off
title VendorTrack Native Windows Server 2016 Setup (Zero Docker)
setlocal
set "WIN_DIR=%~dp0deploy\windows"
if not exist "%WIN_DIR%\setup-native-2016.ps1" (
  echo [ERROR] Could not find deploy\windows\setup-native-2016.ps1
  pause
  exit /b 1
)

net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Requesting Administrator permission for Services, Firewall, and Auto-Backup...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b 0
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%\setup-native-2016.ps1"
echo.
pause
