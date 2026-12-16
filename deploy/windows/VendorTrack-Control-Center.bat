@echo off
title VendorTrack Server Control Center
setlocal EnableDelayedExpansion
set "WIN_DIR=%~dp0"
set "DEPLOY_DIR=%WIN_DIR%.."

:menu
cls
echo ============================================================
echo        VendorTrack Windows Server - Control Center
echo ============================================================
echo.
echo   [1] Open VendorTrack Web Dashboard (Browser)
echo   [2] Check System Status ^& Mobile App Connection Info
echo   [3] Take Full Backup Now (Database + All Photos)
echo   [4] Restore Full Backup from Archive (.tar.gz)
echo   [5] Start / Restart All Services
echo   [6] Stop All Services Safely
echo   [7] View Recent Server Logs (Troubleshoot)
echo   [0] Exit
echo.
set /p choice=Enter choice (0-7): 

if "%choice%"=="1" (
  start "" "http://localhost:3000"
  goto menu
)
if "%choice%"=="2" (
  pushd "%DEPLOY_DIR%"
  docker compose ps
  echo.
  powershell -NoProfile -Command "try { $r = Invoke-RestMethod 'http://127.0.0.1:3001/api/v1/health' -TimeoutSec 3; Write-Host ('API Health: ' + $r.status) -ForegroundColor Green } catch { Write-Host 'API Health: NOT REACHABLE' -ForegroundColor Red }; try { $ip = (Invoke-RestMethod 'https://api.ipify.org' -TimeoutSec 3).Trim(); Write-Host ('Public Server IP: ' + $ip) -ForegroundColor Cyan; Write-Host ('Dashboard URL:    http://' + $ip + ':3000'); Write-Host ('Mobile App URL:   http://' + $ip + ':3001'); Write-Host ('APK Download:     http://' + $ip + ':3000/downloads/vendortrack.apk') } catch {}"
  popd
  pause
  goto menu
)
if "%choice%"=="3" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%Backup-VendorTrack.ps1"
  pause
  goto menu
)
if "%choice%"=="4" (
  set /p bfile=Drag and drop the backup .tar.gz file here and press Enter: 
  set "bfile=%bfile:"=%"
  powershell -NoProfile -ExecutionPolicy Bypass -File "%WIN_DIR%Restore-VendorTrack.ps1" -ArchivePath "%bfile%"
  pause
  goto menu
)
if "%choice%"=="5" (
  pushd "%DEPLOY_DIR%"
  docker compose up -d
  popd
  echo Services started.
  pause
  goto menu
)
if "%choice%"=="6" (
  pushd "%DEPLOY_DIR%"
  docker compose stop
  popd
  echo Services stopped safely (all data preserved).
  pause
  goto menu
)
if "%choice%"=="7" (
  pushd "%DEPLOY_DIR%"
  docker compose logs --tail=60 api web
  popd
  pause
  goto menu
)
if "%choice%"=="0" exit /b 0
goto menu
