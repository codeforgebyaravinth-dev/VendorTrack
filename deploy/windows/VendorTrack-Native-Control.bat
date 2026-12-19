@echo off
title VendorTrack Native Control Center (Windows Server 2016)
setlocal
set "SCRIPT_DIR=%~dp0"

:MENU
cls
echo ============================================================
echo   VendorTrack Native Server Control Center (Zero Docker)
echo ============================================================
echo   1. Check Service Status ^& API Health
echo   2. Open VendorTrack Dashboard (http://localhost:3000)
echo   3. Create Full Backup Archive (.zip)
echo   4. Restore from Backup Archive (.zip)
echo   5. Load Demo Karyana ^& Maneari Data (Optional)
echo   6. Start All Processes
echo   7. Stop All Processes
echo   8. Exit
echo ============================================================
set /p CHOICE="Enter option (1-8): "

if "%CHOICE%"=="1" goto STATUS
if "%CHOICE%"=="2" goto OPEN_WEB
if "%CHOICE%"=="3" goto BACKUP
if "%CHOICE%"=="4" goto RESTORE
if "%CHOICE%"=="5" goto SEED_DEMO
if "%CHOICE%"=="6" goto START_ALL
if "%CHOICE%"=="7" goto STOP_ALL
if "%CHOICE%"=="8" exit /b 0
goto MENU

:STATUS
powershell -NoProfile -Command "if (Get-Service VendorTrack-API -ErrorAction SilentlyContinue) { Get-Service VendorTrack-* | Format-Table Name,Status,StartType -AutoSize } else { Get-ChildItem '%SCRIPT_DIR%..\..\data\pids\*.pid' -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-Content $_ | Select-Object -First 1; $alive = [bool](Get-Process -Id ([int]$p) -ErrorAction SilentlyContinue); Write-Host ($_.BaseName + ': ' + $(if ($alive) {'RUNNING (PID ' + $p + ')'} else {'STOPPED'})) } }; try { (Invoke-WebRequest -Uri 'http://127.0.0.1:3001/api/v1/health' -UseBasicParsing -TimeoutSec 3).Content } catch { Write-Host 'API still starting or offline' -ForegroundColor Yellow }"
pause
goto MENU

:OPEN_WEB
start "" "http://localhost:3000"
goto MENU

:BACKUP
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%Backup-Native-2016.ps1"
pause
goto MENU

:RESTORE
set /p BPATH="Drag & drop .zip backup path and press Enter: "
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%Restore-Native-2016.ps1" -BackupFile "%BPATH:"=%"
pause
goto MENU

:SEED_DEMO
powershell -NoProfile -Command "Push-Location '%SCRIPT_DIR%..\..\backend'; $env:Path = (Get-ChildItem '%SCRIPT_DIR%..\..\runtime\node' -Filter node.exe -Recurse | Select-Object -First 1).DirectoryName + ';' + $env:Path; & pnpm prisma:seed-demo; Pop-Location"
pause
goto MENU

:START_ALL
powershell -NoProfile -Command "if (Get-Service VendorTrack-API -ErrorAction SilentlyContinue) { Start-Service VendorTrack-Postgres,VendorTrack-Redis,VendorTrack-Centrifugo,VendorTrack-API,VendorTrack-Web } else { & '%SCRIPT_DIR%Start-Native-UserSpace.ps1' }"
pause
goto MENU

:STOP_ALL
powershell -NoProfile -Command "if (Get-Service VendorTrack-API -ErrorAction SilentlyContinue) { Stop-Service VendorTrack-Web,VendorTrack-API,VendorTrack-Centrifugo,VendorTrack-Redis,VendorTrack-Postgres -ErrorAction SilentlyContinue } else { & '%SCRIPT_DIR%Stop-Native-UserSpace.ps1' }"
pause
goto MENU
