#Requires -Version 5.1
<#
.SYNOPSIS
  Zero-Docker Native Installer for VendorTrack on Windows Server 2016 / 2019 / 2022.
  Automatically adapts to Administrator (Windows Services + Firewall) OR Standard User (Zero-UAC User-Space).
#>
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$ScriptDir   = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir   = Split-Path -Parent $ScriptDir
$RootDir     = Split-Path -Parent $DeployDir
$BackendDir  = Join-Path $RootDir 'backend'
$WebDir      = Join-Path $RootDir 'web'
$RuntimeDir  = Join-Path $RootDir 'runtime'
$DlDir       = Join-Path $RuntimeDir 'downloads'
$DataDir     = Join-Path $RootDir 'data'
$PgDataDir   = Join-Path $DataDir 'postgres'
$RedisData   = Join-Path $DataDir 'redis'
$UploadsDir  = Join-Path $DataDir 'uploads'
$LogsDir     = Join-Path $DataDir 'logs'
$PidsDir     = Join-Path $DataDir 'pids'
$BackupsDir  = Join-Path $DeployDir 'backups'
$SecretsFile = Join-Path $ScriptDir 'native-secrets.env'

$IsAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
  [Security.Principal.WindowsBuiltInRole]::Administrator
)

function Write-Step($msg) {
  Write-Host "`n==> $msg" -ForegroundColor Cyan
}

function New-RandomHex([int]$Bytes = 20) {
  $buf = New-Object byte[] $Bytes
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($buf)
  return ($buf | ForEach-Object { $_.ToString('x2') }) -join ''
}

function Get-FileIfMissing([string]$Url, [string]$OutPath, [string]$Label) {
  if (Test-Path $OutPath) {
    Write-Host "  Cached: $Label" -ForegroundColor Gray
    return
  }
  Write-Host "  Downloading $Label..." -ForegroundColor Yellow
  Invoke-WebRequest -Uri $Url -OutFile $OutPath -UseBasicParsing -TimeoutSec 300
}

function Expand-ZipClean([string]$ZipPath, [string]$DestDir) {
  if (Test-Path $DestDir) { return }
  New-Item -ItemType Directory -Force -Path $DestDir | Out-Null
  Expand-Archive -Path $ZipPath -DestinationPath $DestDir -Force
}

Clear-Host
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  VendorTrack Native Windows Server 2016 Installer (Zero Docker) " -ForegroundColor White
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "Install Root: $RootDir" -ForegroundColor Gray
Write-Host "Privilege Mode: $(if ($IsAdmin) { 'Administrator (Windows Services + Firewall)' } else { 'Standard User-Space (No Admin / No UAC)' })" -ForegroundColor Yellow

$driveLetter = (Split-Path -Qualifier $RootDir).TrimEnd(':')
$drive = Get-PSDrive -Name $driveLetter
$freeGb = [math]::Round($drive.Free / 1GB, 2)
Write-Host "Drive ${driveLetter}: Free Space = ${freeGb} GB" -ForegroundColor Gray
if ($drive.Free -lt 1.5GB) {
  throw "Insufficient free disk space on ${driveLetter}: (${freeGb} GB). Need at least 1.5 GB free."
}

New-Item -ItemType Directory -Force -Path $RuntimeDir, $DlDir, $DataDir, $PgDataDir, $RedisData, $UploadsDir, $LogsDir, $PidsDir, $BackupsDir | Out-Null

# 1. VC++ Runtime check (skip elevation if non-admin; copy bundled pgsql runtime DLLs if available)
Write-Step "[1/8] Checking Microsoft VC++ x64 Runtime..."
if (-not (Test-Path "$env:SystemRoot\System32\vcruntime140_1.dll")) {
  if ($IsAdmin) {
    $vcExe = Join-Path $DlDir 'vc_redist.x64.exe'
    Get-FileIfMissing 'https://aka.ms/vs/17/release/vc_redist.x64.exe' $vcExe 'VC++ Redistributable x64'
    Write-Host "  Installing VC++ Runtime silently..." -ForegroundColor Yellow
    $proc = Start-Process -FilePath $vcExe -ArgumentList '/install', '/quiet', '/norestart' -Wait -PassThru
    Remove-Item $vcExe -Force -ErrorAction SilentlyContinue
  } else {
    Write-Host "  Running as standard user; skipping admin VC++ installer (will reuse portable PostgreSQL runtime DLLs if present)." -ForegroundColor Yellow
  }
} else {
  Write-Host "  VC++ Runtime already present." -ForegroundColor Green
}

# 2. Download & Extract Portable Windows Binaries
Write-Step "[2/8] Fetching portable runtimes (Node 20, PostgreSQL 16, Redis 5, Centrifugo 5)..."

$nodeZip = Join-Path $DlDir 'node20.zip'
$nodeDir = Join-Path $RuntimeDir 'node'
if (-not (Test-Path $nodeDir)) {
  Get-FileIfMissing 'https://nodejs.org/dist/v20.20.2/node-v20.20.2-win-x64.zip' $nodeZip 'Node.js v20.20.2 LTS'
  Expand-ZipClean $nodeZip $nodeDir
  Remove-Item $nodeZip -Force -ErrorAction SilentlyContinue
}
$NodeExe = (Get-ChildItem -Path $nodeDir -Filter 'node.exe' -Recurse | Select-Object -First 1).FullName
$NodeBinDir = Split-Path -Parent $NodeExe
$NpmCmd = Join-Path $NodeBinDir 'npm.cmd'

$pgZip = Join-Path $DlDir 'postgres16.zip'
$pgDir = Join-Path $RuntimeDir 'postgres'
if (-not (Test-Path $pgDir)) {
  Get-FileIfMissing 'https://get.enterprisedb.com/postgresql/postgresql-16.6-1-windows-x64-binaries.zip' $pgZip 'PostgreSQL 16.6 Binaries'
  Expand-ZipClean $pgZip $pgDir
  Remove-Item $pgZip -Force -ErrorAction SilentlyContinue
}
$PostgresExe = (Get-ChildItem -Path $pgDir -Filter 'postgres.exe' -Recurse | Select-Object -First 1).FullName
$PgBinDir    = Split-Path -Parent $PostgresExe
$InitDbExe   = Join-Path $PgBinDir 'initdb.exe'
$PsqlExe     = Join-Path $PgBinDir 'psql.exe'

$redisZip = Join-Path $DlDir 'redis5.zip'
$redisDir = Join-Path $RuntimeDir 'redis'
if (-not (Test-Path $redisDir)) {
  Get-FileIfMissing 'https://github.com/tporadowski/redis/releases/download/v5.0.14.1/Redis-x64-5.0.14.1.zip' $redisZip 'Redis 5.0.14 Windows'
  Expand-ZipClean $redisZip $redisDir
  Remove-Item $redisZip -Force -ErrorAction SilentlyContinue
}
$RedisExe = (Get-ChildItem -Path $redisDir -Filter 'redis-server.exe' -Recurse | Select-Object -First 1).FullName

$centZip = Join-Path $DlDir 'centrifugo5.zip'
$centDir = Join-Path $RuntimeDir 'centrifugo'
if (-not (Test-Path $centDir)) {
  Get-FileIfMissing 'https://github.com/centrifugal/centrifugo/releases/download/v5.4.9/centrifugo_5.4.9_windows_amd64.zip' $centZip 'Centrifugo v5.4.9'
  Expand-ZipClean $centZip $centDir
  Remove-Item $centZip -Force -ErrorAction SilentlyContinue
}
$CentExe = (Get-ChildItem -Path $centDir -Filter 'centrifugo.exe' -Recurse | Select-Object -First 1).FullName

$NssmExe = $null
if ($IsAdmin) {
  $nssmZip = Join-Path $DlDir 'nssm.zip'
  $nssmDir = Join-Path $RuntimeDir 'nssm'
  if (-not (Test-Path $nssmDir)) {
    Get-FileIfMissing 'https://nssm.cc/release/nssm-2.24.zip' $nssmZip 'NSSM Service Manager'
    Expand-ZipClean $nssmZip $nssmDir
    Remove-Item $nssmZip -Force -ErrorAction SilentlyContinue
  }
  $NssmExe = (Get-ChildItem -Path $nssmDir -Filter 'nssm.exe' -Recurse | Where-Object { $_.FullName -match 'win64' } | Select-Object -First 1).FullName
  if (-not $NssmExe) {
    $NssmExe = (Get-ChildItem -Path $nssmDir -Filter 'nssm.exe' -Recurse | Select-Object -First 1).FullName
  }
}

# Copy VC++ runtime DLLs bundled inside Postgres bin to Node/Redis folders if system lacks them
foreach ($dll in @('vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll')) {
  $srcDll = Join-Path $PgBinDir $dll
  if (Test-Path $srcDll) {
    foreach ($dstDir in @($NodeBinDir, (Split-Path -Parent $RedisExe))) {
      $dstDll = Join-Path $dstDir $dll
      if (-not (Test-Path $dstDll)) {
        Copy-Item -Path $srcDll -Destination $dstDll -Force -ErrorAction SilentlyContinue
      }
    }
  }
}

$env:Path = "$NodeBinDir;$PgBinDir;$env:Path"

# 3. Generate Secrets & Config Files
Write-Step "[3/8] Configuring secrets, .env files, Redis & Centrifugo..."
if (-not (Test-Path $SecretsFile)) {
  $pgPass     = New-RandomHex 16
  $redisPass  = New-RandomHex 16
  $centApi    = New-RandomHex 24
  $centHmac   = New-RandomHex 32
  $jwtAccess  = New-RandomHex 32
  $jwtRefresh = New-RandomHex 32
  Set-Content -Path $SecretsFile -Value (@(
    "PG_PASS=$pgPass"
    "REDIS_PASS=$redisPass"
    "CENT_API=$centApi"
    "CENT_HMAC=$centHmac"
    "JWT_ACCESS=$jwtAccess"
    "JWT_REFRESH=$jwtRefresh"
  ) -join "`r`n") -Encoding ASCII
} else {
  $map = @{}
  Get-Content $SecretsFile | ForEach-Object { if ($_ -match '^([^=]+)=(.*)$') { $map[$matches[1]] = $matches[2] } }
  $pgPass     = $map['PG_PASS']
  $redisPass  = $map['REDIS_PASS']
  $centApi    = $map['CENT_API']
  $centHmac   = $map['CENT_HMAC']
  $jwtAccess  = $map['JWT_ACCESS']
  $jwtRefresh = $map['JWT_REFRESH']
}

Set-Content -Path (Join-Path $BackendDir '.env') -Value (@(
  "PORT=3001"
  "DATABASE_URL=postgresql://vendortrack:${pgPass}@127.0.0.1:5432/vendortrack?schema=public"
  "REDIS_HOST=127.0.0.1"
  "REDIS_PORT=6379"
  "REDIS_PASSWORD=$redisPass"
  "STORAGE_DRIVER=local"
  "LOCAL_STORAGE_DIR=$UploadsDir"
  "CENTRIFUGO_API_URL=http://127.0.0.1:8000/api"
  "CENTRIFUGO_API_KEY=$centApi"
  "CENTRIFUGO_TOKEN_HMAC_SECRET_KEY=$centHmac"
  "JWT_ACCESS_SECRET=$jwtAccess"
  "JWT_REFRESH_SECRET=$jwtRefresh"
  "CORS_ORIGIN=*"
  "SEED_ADMIN_EMAIL=admin@vendortrack.local"
  "SEED_ADMIN_PASSWORD=ChangeMe123!"
  "SEED_ADMIN_NAME=Puneet Admin"
) -join "`r`n") -Encoding ASCII

Set-Content -Path (Join-Path $WebDir '.env.local') -Value (@(
  "NEXT_PUBLIC_API_URL=/api/v1"
  "NEXT_PUBLIC_CENTRIFUGO_WS_URL=auto"
  "INTERNAL_API_ORIGIN=http://127.0.0.1:3001"
) -join "`r`n") -Encoding ASCII

$redisConfPath = Join-Path $RedisData 'redis.conf'
$redisDirSlash = $RedisData -replace '\\', '/'
Set-Content -Path $redisConfPath -Value (@(
  "bind 127.0.0.1"
  "port 6379"
  "requirepass $redisPass"
  "appendonly yes"
  "dir `"$redisDirSlash`""
) -join "`r`n") -Encoding ASCII

$centConfPath = Join-Path $ScriptDir 'native-centrifugo.json'
$centJson = @{
  port = 8000
  address = '0.0.0.0'
  allowed_origins = @('*')
  api_key = $centApi
  token_hmac_secret_key = $centHmac
  namespaces = @(
    @{
      name = 'company'
      presence = $true
      history_size = 50
      history_ttl = '300s'
      allow_subscribe_for_client = $true
    }
  )
} | ConvertTo-Json -Depth 6
Set-Content -Path $centConfPath -Value $centJson -Encoding ASCII

function Install-VtService([string]$Name, [string]$Exe, [string]$Args, [string]$AppDir, [string[]]$DependsOn = @(), [hashtable]$EnvVars = @{}) {
  & $NssmExe stop $Name *> $null
  & $NssmExe remove $Name confirm *> $null
  & $NssmExe install $Name $Exe $Args | Out-Null
  & $NssmExe set $Name AppDirectory $AppDir | Out-Null
  & $NssmExe set $Name Start SERVICE_AUTO_START | Out-Null
  & $NssmExe set $Name AppStdout (Join-Path $LogsDir "$Name.out.log") | Out-Null
  & $NssmExe set $Name AppStderr (Join-Path $LogsDir "$Name.err.log") | Out-Null
  & $NssmExe set $Name AppRotateFiles 1 | Out-Null
  & $NssmExe set $Name AppRotateBytes 5242880 | Out-Null
  if ($DependsOn.Count -gt 0) {
    & $NssmExe set $Name DependOnService ($DependsOn -join ' ') | Out-Null
  }
  if ($EnvVars.Count -gt 0) {
    $envArr = $EnvVars.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }
    & $NssmExe set $Name AppEnvironmentExtra @envArr | Out-Null
  }
}

# 4. Initialize PostgreSQL & start base services
Write-Step "[4/8] Initializing PostgreSQL 16 & starting Redis / Centrifugo..."
if (-not (Test-Path (Join-Path $PgDataDir 'PG_VERSION'))) {
  & $InitDbExe -D $PgDataDir -U postgres -A trust -E UTF8 --locale=C
  if ($LASTEXITCODE -ne 0) { throw "PostgreSQL initdb failed" }
  Add-Content -Path (Join-Path $PgDataDir 'postgresql.conf') -Value "`r`nlisten_addresses = '127.0.0.1'`r`nport = 5432`r`n"
}

if ($IsAdmin -and $NssmExe) {
  Install-VtService 'VendorTrack-Postgres' $PostgresExe "-D `"$PgDataDir`"" $PgBinDir
  Install-VtService 'VendorTrack-Redis' $RedisExe "`"$redisConfPath`"" $RedisData
  Install-VtService 'VendorTrack-Centrifugo' $CentExe "-c `"$centConfPath`"" $ScriptDir
  Start-Service 'VendorTrack-Postgres'
  Start-Service 'VendorTrack-Redis'
  Start-Service 'VendorTrack-Centrifugo'
} else {
  # Stop previous user-space instances if re-running
  & (Join-Path $ScriptDir 'Stop-Native-UserSpace.ps1')
  $pgOut = Join-Path $LogsDir 'VendorTrack-Postgres.out.log'
  $pgErr = Join-Path $LogsDir 'VendorTrack-Postgres.err.log'
  $pgProc = Start-Process -FilePath $PostgresExe -ArgumentList "-D `"$PgDataDir`"" -WorkingDirectory $PgBinDir -WindowStyle Hidden -RedirectStandardOutput $pgOut -RedirectStandardError $pgErr -PassThru
  Set-Content -Path (Join-Path $PidsDir 'VendorTrack-Postgres.pid') -Value $pgProc.Id -Encoding ASCII

  $rdProc = Start-Process -FilePath $RedisExe -ArgumentList "`"$redisConfPath`"" -WorkingDirectory $RedisData -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogsDir 'VendorTrack-Redis.out.log') -RedirectStandardError (Join-Path $LogsDir 'VendorTrack-Redis.err.log') -PassThru
  Set-Content -Path (Join-Path $PidsDir 'VendorTrack-Redis.pid') -Value $rdProc.Id -Encoding ASCII

  $ctProc = Start-Process -FilePath $CentExe -ArgumentList "-c `"$centConfPath`"" -WorkingDirectory $ScriptDir -WindowStyle Hidden -RedirectStandardOutput (Join-Path $LogsDir 'VendorTrack-Centrifugo.out.log') -RedirectStandardError (Join-Path $LogsDir 'VendorTrack-Centrifugo.err.log') -PassThru
  Set-Content -Path (Join-Path $PidsDir 'VendorTrack-Centrifugo.pid') -Value $ctProc.Id -Encoding ASCII
}

$pgReady = $false
for ($i = 0; $i -lt 25; $i++) {
  & $PsqlExe -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "SELECT 1;" *> $null
  if ($LASTEXITCODE -eq 0) { $pgReady = $true; break }
  Start-Sleep -Seconds 2
}
if (-not $pgReady) { throw "PostgreSQL did not start cleanly. Check $LogsDir\VendorTrack-Postgres.err.log" }

$roleSql = "DO `$`$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='vendortrack') THEN CREATE ROLE vendortrack WITH LOGIN PASSWORD '$pgPass'; ELSE ALTER ROLE vendortrack WITH PASSWORD '$pgPass'; END IF; END `$`$;"
& $PsqlExe -h 127.0.0.1 -p 5432 -U postgres -d postgres -c $roleSql | Out-Null
$dbExists = & $PsqlExe -h 127.0.0.1 -p 5432 -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='vendortrack';"
if ($dbExists -ne '1') {
  & $PsqlExe -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "CREATE DATABASE vendortrack OWNER vendortrack;" | Out-Null
}
& $PsqlExe -h 127.0.0.1 -p 5432 -U postgres -d vendortrack -c "GRANT ALL PRIVILEGES ON DATABASE vendortrack TO vendortrack; GRANT ALL ON SCHEMA public TO vendortrack;" | Out-Null

# 5. Build Backend & Prisma
Write-Step "[5/8] Installing & Building NestJS Backend + Prisma Migrations..."
$pnpmCmd = Join-Path $NodeBinDir 'pnpm.cmd'
if (-not (Test-Path $pnpmCmd)) {
  & $NpmCmd install -g pnpm@10 --loglevel error
}

Push-Location $BackendDir
try {
  & $pnpmCmd install --no-frozen-lockfile
  if ($LASTEXITCODE -ne 0) { throw "Backend pnpm install failed" }
  & $pnpmCmd exec prisma generate
  & $pnpmCmd exec prisma migrate deploy
  if ($LASTEXITCODE -ne 0) { throw "Prisma migrate deploy failed" }
  & $pnpmCmd build
  if ($LASTEXITCODE -ne 0) { throw "Backend build failed" }
  & $pnpmCmd prisma:seed
} finally {
  Pop-Location
}

# 6. Build Web Dashboard
Write-Step "[6/8] Installing & Building Next.js Web Dashboard..."
Push-Location $WebDir
try {
  $env:NEXT_PUBLIC_API_URL = '/api/v1'
  $env:NEXT_PUBLIC_CENTRIFUGO_WS_URL = 'auto'
  $env:INTERNAL_API_ORIGIN = 'http://127.0.0.1:3001'
  $env:NEXT_OUTPUT_STANDALONE = 'false'
  & $pnpmCmd install --no-frozen-lockfile
  if ($LASTEXITCODE -ne 0) { throw "Web pnpm install failed" }
  & $pnpmCmd build
  if ($LASTEXITCODE -ne 0) { throw "Web build failed" }
} finally {
  Pop-Location
}

# 7. Start API & Web + Firewall / Startup integration
Write-Step "[7/8] Launching VendorTrack API (3001) & Web Dashboard (3000)..."
$BackendMain = Join-Path $BackendDir 'dist\main.js'
$NextBin     = Join-Path $WebDir 'node_modules\next\dist\bin\next'

if ($IsAdmin -and $NssmExe) {
  Install-VtService 'VendorTrack-API' $NodeExe "`"$BackendMain`"" $BackendDir @('VendorTrack-Postgres','VendorTrack-Redis','VendorTrack-Centrifugo')
  Install-VtService 'VendorTrack-Web' $NodeExe "`"$NextBin`" start -p 3000 -H 0.0.0.0" $WebDir @('VendorTrack-API') @{
    NODE_ENV = 'production'
    INTERNAL_API_ORIGIN = 'http://127.0.0.1:3001'
  }
  Start-Service 'VendorTrack-API'
  Start-Service 'VendorTrack-Web'

  @(
    @{ Name = 'VendorTrack Web Dashboard (3000)'; Port = 3000 },
    @{ Name = 'VendorTrack Mobile API (3001)'; Port = 3001 },
    @{ Name = 'VendorTrack Realtime Sync (8000)'; Port = 8000 }
  ) | ForEach-Object {
    if (-not (Get-NetFirewallRule -DisplayName $_.Name -ErrorAction SilentlyContinue)) {
      New-NetFirewallRule -DisplayName $_.Name -Direction Inbound -Protocol TCP -LocalPort $_.Port -Action Allow -Profile Any | Out-Null
    }
  }
} else {
  & (Join-Path $ScriptDir 'Start-Native-UserSpace.ps1')
  # Auto-start on current user login without Admin
  $startupDir = [Environment]::GetFolderPath('Startup')
  if (Test-Path $startupDir) {
    $startRunner = Join-Path $ScriptDir 'Start-Native-UserSpace.ps1'
    $vbs = "CreateObject(`"Wscript.Shell`").Run `"powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"`"$startRunner`"`"`", 0, False"
    Set-Content -Path (Join-Path $startupDir 'VendorTrack-AutoStart.vbs') -Value $vbs -Encoding ASCII
  }
}

# 8. Backup Schedule + Desktop Shortcuts
Write-Step "[8/8] Creating Desktop Shortcuts & Daily 11:00 PM Backup..."
$backupScript = Join-Path $ScriptDir 'Backup-Native-2016.ps1'
try {
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$backupScript`""
  $trigger = New-ScheduledTaskTrigger -Daily -At 11:00PM
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  Register-ScheduledTask -TaskName 'VendorTrack-Daily-Backup' -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
} catch {}

$desktop = [Environment]::GetFolderPath('Desktop')
if (Test-Path $desktop) {
  Set-Content -Path (Join-Path $desktop 'VendorTrack Dashboard.url') -Value "[InternetShortcut]`r`nURL=http://localhost:3000`r`n" -Encoding ASCII
  $wsh = New-Object -ComObject WScript.Shell
  $lnk = $wsh.CreateShortcut((Join-Path $desktop 'VendorTrack Control Center.lnk'))
  $lnk.TargetPath = Join-Path $ScriptDir 'VendorTrack-Native-Control.bat'
  $lnk.WorkingDirectory = $ScriptDir
  $lnk.Save()
}

$apiOk = $false
for ($i = 0; $i -lt 25; $i++) {
  try {
    $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3001/api/v1/health' -UseBasicParsing -TimeoutSec 3
    if ($r.StatusCode -eq 200) { $apiOk = $true; break }
  } catch {}
  Start-Sleep -Seconds 2
}

$publicIp = $null
try { $publicIp = (Invoke-RestMethod -Uri 'https://api.ipify.org' -TimeoutSec 4).Trim() } catch {}
$displayIp = if ($publicIp) { $publicIp } else { '138.252.35.2' }

Write-Host "`n=================================================================" -ForegroundColor Green
Write-Host "  VENDORTRACK IS RUNNING ON THIS WINDOWS SERVER!                " -ForegroundColor Green
Write-Host "=================================================================" -ForegroundColor Green
Write-Host "API Health:           $(if ($apiOk) { 'ONLINE (200 OK)' } else { 'WARMING UP - check logs' })" -ForegroundColor White
Write-Host "Local Dashboard:      http://localhost:3000" -ForegroundColor White
Write-Host "Public Dashboard:     http://${displayIp}:3000" -ForegroundColor White
Write-Host "Android Server URL:   http://${displayIp}:3001" -ForegroundColor Cyan
Write-Host "Admin Login:          admin@vendortrack.local / ChangeMe123!" -ForegroundColor Yellow
if (-not $IsAdmin) {
  Write-Host "`n[STANDARD USER NOTE]: Installed cleanly in $RootDir with ZERO Admin." -ForegroundColor Yellow
  Write-Host "If phones cannot reach http://${displayIp}:3001 from outside, ask Admin (Superclient/cloudin)" -ForegroundColor Yellow
  Write-Host "or hosting panel to allow inbound TCP ports 3000, 3001, and 8000." -ForegroundColor Yellow
}
Write-Host "=================================================================`n" -ForegroundColor Green

try { Start-Process 'http://localhost:3000' } catch {}
