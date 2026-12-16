#Requires -Version 5.1
<#
.SYNOPSIS
  One-click setup & launcher for VendorTrack on Windows Server (2019 / 2022 / Windows 10 / 11).
#>
$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir = Split-Path -Parent $ScriptDir
$RootDir = Split-Path -Parent $DeployDir
$EnvFile = Join-Path $DeployDir '.env'
$BackupsDir = Join-Path $DeployDir 'backups'

function Write-Step($msg) {
  Write-Host "`n==> $msg" -ForegroundColor Cyan
}

function New-RandomHex([int]$Bytes = 24) {
  $buf = New-Object byte[] $Bytes
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($buf)
  return ($buf | ForEach-Object { $_.ToString('x2') }) -join ''
}

Clear-Host
Write-Host "============================================================" -ForegroundColor Indigo
Write-Host "   VendorTrack - Windows Server One-Click Setup & Start     " -ForegroundColor White
Write-Host "============================================================" -ForegroundColor Indigo
Write-Host "Install Folder: $RootDir`n" -ForegroundColor Gray

# 1. Verify Docker & Docker Compose
Write-Step "[1/7] Checking Docker Desktop / Docker Engine..."
$dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerCmd) {
  Write-Host "Docker was not found on this Windows Server." -ForegroundColor Yellow
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Host "Attempting automatic Docker Desktop install via winget..." -ForegroundColor Yellow
    winget install --id Docker.DockerDesktop -e --accept-source-agreements --accept-package-agreements
    Write-Host "`nDocker Desktop was installed! Please launch Docker Desktop once (or reboot if Windows asks), then double-click 1-CLICK-WINDOWS-SERVER-START.bat again." -ForegroundColor Green
    exit 0
  } else {
    Write-Host "Please install Docker Desktop for Windows from https://www.docker.com/products/docker-desktop/" -ForegroundColor Red
    Write-Host "After installing and opening Docker Desktop, double-click 1-CLICK-WINDOWS-SERVER-START.bat again." -ForegroundColor Yellow
    exit 1
  }
}

# Wait briefly if Docker Desktop is still starting up
$dockerReady = $false
for ($i = 0; $i -lt 24; $i++) {
  try {
    docker info > $null 2>&1
    if ($LASTEXITCODE -eq 0) {
      $dockerReady = $true
      break
    }
  } catch {}
  if ($i -eq 0) {
    Write-Host "Waiting for Docker Engine to be ready (starting Docker Desktop if needed)..." -ForegroundColor Yellow
    $desktopExe = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
    if (Test-Path $desktopExe) {
      Start-Process -FilePath $desktopExe -ErrorAction SilentlyContinue
    }
  }
  Start-Sleep -Seconds 5
}

if (-not $dockerReady) {
  Write-Host "Docker Engine did not respond yet. Please open Docker Desktop until the whale icon turns steady green, then run this script again." -ForegroundColor Red
  exit 1
}
Write-Host "Docker Engine is running." -ForegroundColor Green

# 2. Generate secure .env automatically on first run
Write-Step "[2/7] Checking server configuration (.env)..."
if (-not (Test-Path $EnvFile)) {
  $pgPass = New-RandomHex 16
  $redisPass = New-RandomHex 16
  $minioPass = New-RandomHex 16
  $centApi = New-RandomHex 24
  $centHmac = New-RandomHex 32
  $centAdmin = New-RandomHex 16
  $jwtAccess = New-RandomHex 32
  $jwtRefresh = New-RandomHex 32

  $envLines = @(
    "# Auto-generated securely by VendorTrack Windows Server Installer"
    "POSTGRES_DB=vendortrack"
    "POSTGRES_USER=vendortrack"
    "POSTGRES_PASSWORD=$pgPass"
    "POSTGRES_PORT=5432"
    ""
    "REDIS_PORT=6379"
    "REDIS_PASSWORD=$redisPass"
    ""
    "MINIO_ROOT_USER=vendortrack_minio"
    "MINIO_ROOT_PASSWORD=$minioPass"
    "MINIO_BUCKET=vendortrack-attachments"
    "MINIO_API_PORT=9000"
    "MINIO_CONSOLE_PORT=9001"
    ""
    "CENTRIFUGO_PORT=8000"
    "CENTRIFUGO_API_KEY=$centApi"
    "CENTRIFUGO_TOKEN_HMAC_SECRET_KEY=$centHmac"
    "CENTRIFUGO_ADMIN_PASSWORD=admin"
    "CENTRIFUGO_ADMIN_SECRET=$centAdmin"
    ""
    "API_PORT=3001"
    "JWT_ACCESS_SECRET=$jwtAccess"
    "JWT_REFRESH_SECRET=$jwtRefresh"
    "CORS_ORIGIN=*"
    ""
    "# Initial Owner Login (Change password after first login in My Profile)"
    "SEED_ADMIN_EMAIL=admin@vendortrack.local"
    "SEED_ADMIN_PASSWORD=ChangeMe123!"
    "SEED_ADMIN_NAME=Puneet Admin"
    ""
    "WEB_PORT=3000"
    "NEXT_PUBLIC_API_URL=/api/v1"
    "NEXT_PUBLIC_CENTRIFUGO_WS_URL=auto"
  )
  Set-Content -Path $EnvFile -Value ($envLines -join "`r`n") -Encoding UTF8
  Write-Host "Created secure unique secrets in $EnvFile" -ForegroundColor Green
} else {
  Write-Host "Using existing configuration: $EnvFile" -ForegroundColor Gray
}

New-Item -ItemType Directory -Force -Path $BackupsDir | Out-Null

# 3. Open Windows Firewall Ports
Write-Step "[3/7] Configuring Windows Firewall ports (3000, 3001, 8000)..."
$firewallPorts = @(
  @{ Name = "VendorTrack Web Dashboard (3000)"; Port = 3000 },
  @{ Name = "VendorTrack Mobile API (3001)"; Port = 3001 },
  @{ Name = "VendorTrack Realtime Sync (8000)"; Port = 8000 }
)
foreach ($rule in $firewallPorts) {
  try {
    $existing = Get-NetFirewallRule -DisplayName $rule.Name -ErrorAction SilentlyContinue
    if (-not $existing) {
      New-NetFirewallRule -DisplayName $rule.Name -Direction Inbound -Protocol TCP -LocalPort $rule.Port -Action Allow -Profile Any | Out-Null
      Write-Host "Opened TCP port $($rule.Port)" -ForegroundColor Green
    } else {
      Write-Host "Firewall rule already active for port $($rule.Port)" -ForegroundColor Gray
    }
  } catch {
    Write-Host "Note: Could not update firewall rule for port $($rule.Port) (check manually if not Admin)." -ForegroundColor Yellow
  }
}

# 4. Build & Start Production Containers
Write-Step "[4/7] Building & Starting VendorTrack services (first run takes 2-5 mins)..."
Push-Location $DeployDir
try {
  docker compose up -d --build
  if ($LASTEXITCODE -ne 0) {
    throw "docker compose up failed with exit code $LASTEXITCODE"
  }
} finally {
  Pop-Location
}

# 5. Wait for API & Web health
Write-Step "[5/7] Waiting for VendorTrack API & Web Dashboard to become ready..."
$apiOk = $false
for ($i = 0; $i -lt 36; $i++) {
  try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:3001/api/v1/health" -UseBasicParsing -TimeoutSec 3
    if ($resp.StatusCode -eq 200) {
      $apiOk = $true
      break
    }
  } catch {}
  Start-Sleep -Seconds 5
}
if ($apiOk) {
  Write-Host "VendorTrack API is ONLINE!" -ForegroundColor Green
} else {
  Write-Host "API is still warming up; check status in VendorTrack Control Center." -ForegroundColor Yellow
}

# 6. Register Daily 11:00 PM Automatic Backup in Windows Task Scheduler
Write-Step "[6/7] Scheduling daily 11:00 PM automatic full backup..."
$backupScript = Join-Path $ScriptDir 'Backup-VendorTrack.ps1'
try {
  $taskName = "VendorTrack-Daily-Backup"
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$backupScript`""
  $trigger = New-ScheduledTaskTrigger -Daily -At 11:00PM
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
  Write-Host "Scheduled daily auto-backup at 11:00 PM -> $BackupsDir" -ForegroundColor Green
} catch {
  Write-Host "Could not register Windows Task Scheduler job automatically (you can still run Backups manually)." -ForegroundColor Yellow
}

# 7. Create Desktop Shortcuts
Write-Step "[7/7] Adding Desktop Shortcuts..."
$desktop = [Environment]::GetFolderPath('Desktop')
if (Test-Path $desktop) {
  $urlPath = Join-Path $desktop 'VendorTrack Dashboard.url'
  Set-Content -Path $urlPath -Value "[InternetShortcut]`r`nURL=http://localhost:3000`r`n" -Encoding ASCII

  $wsh = New-Object -ComObject WScript.Shell
  $lnk = $wsh.CreateShortcut((Join-Path $desktop 'VendorTrack Control Center.lnk'))
  $lnk.TargetPath = Join-Path $ScriptDir 'VendorTrack-Control-Center.bat'
  $lnk.WorkingDirectory = $ScriptDir
  $lnk.Description = 'Start, Stop, Check Status & Take Backups for VendorTrack'
  $lnk.Save()
  Write-Host "Added Desktop shortcuts: 'VendorTrack Dashboard' and 'VendorTrack Control Center'." -ForegroundColor Green
}

# Detect Server IP addresses cleanly
$localIps = @()
try {
  $localIps = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
    $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -notlike '172.17.*'
  } | Select-Object -ExpandProperty IPAddress -Unique)
} catch {}

$publicIp = $null
try {
  $publicIp = (Invoke-RestMethod -Uri "https://api.ipify.org" -TimeoutSec 4).Trim()
} catch {}

$displayIp = if ($publicIp) { $publicIp } elseif ($localIps.Count -gt 0) { $localIps[0] } else { "<YOUR-SERVER-IP>" }

Write-Host "`n============================================================" -ForegroundColor Green
Write-Host "   VENDORTRACK IS LIVE ON YOUR WINDOWS SERVER!              " -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Web Dashboard (This Server):  http://localhost:3000" -ForegroundColor White
Write-Host "Web Dashboard (Any PC/Phone): http://${displayIp}:3000" -ForegroundColor White
Write-Host "Android App Server URL:       http://${displayIp}:3001" -ForegroundColor Cyan
Write-Host "Android APK Download Link:    http://${displayIp}:3000/downloads/vendortrack.apk" -ForegroundColor Cyan
Write-Host ""
Write-Host "Initial Owner Login:" -ForegroundColor Yellow
Write-Host "  Email:    admin@vendortrack.local"
Write-Host "  Password: ChangeMe123!  (Please change this inside My Profile)"
Write-Host ""
Write-Host "Daily automatic backups save to: $BackupsDir" -ForegroundColor Gray
Write-Host "============================================================`n" -ForegroundColor Green

try {
  Start-Process "http://localhost:3000"
} catch {}
