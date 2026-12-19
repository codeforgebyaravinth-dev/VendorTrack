#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

$ScriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir  = Split-Path -Parent $ScriptDir
$RootDir    = Split-Path -Parent $DeployDir
$PgDumpExe  = (Get-ChildItem -Path (Join-Path $RootDir 'runtime\postgres') -Filter 'pg_dump.exe' -Recurse | Select-Object -First 1).FullName
$UploadsDir = Join-Path $RootDir 'data\uploads'
$BackupsDir = Join-Path $DeployDir 'backups'
$Secrets    = Join-Path $ScriptDir 'native-secrets.env'

if (-not $PgDumpExe -or -not (Test-Path $Secrets)) {
  throw "Native PostgreSQL runtime or secrets file not found. Run 1-CLICK-WINDOWS-SERVER-2016-NATIVE.bat first."
}

$pgPass = ''
Get-Content $Secrets | ForEach-Object { if ($_ -match '^PG_PASS=(.*)$') { $pgPass = $matches[1] } }

New-Item -ItemType Directory -Force -Path $BackupsDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$stageDir = Join-Path $BackupsDir "tmp_$stamp"
$zipOut   = Join-Path $BackupsDir "vendortrack_native_$stamp.zip"

New-Item -ItemType Directory -Force -Path $stageDir | Out-Null
try {
  $env:PGPASSWORD = $pgPass
  & $PgDumpExe -h 127.0.0.1 -p 5432 -U vendortrack -d vendortrack --clean --if-exists -f (Join-Path $stageDir 'database.sql')
  if ($LASTEXITCODE -ne 0) { throw "pg_dump failed" }

  if (Test-Path $UploadsDir) {
    Copy-Item -Path $UploadsDir -Destination (Join-Path $stageDir 'uploads') -Recurse -Force
  }
  Compress-Archive -Path "$stageDir\*" -DestinationPath $zipOut -CompressionLevel Optimal -Force
  Write-Host "Backup created: $zipOut" -ForegroundColor Green
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item $stageDir -Recurse -Force -ErrorAction SilentlyContinue
}

# Keep latest 14 backups
Get-ChildItem -Path $BackupsDir -Filter 'vendortrack_native_*.zip' |
  Sort-Object LastWriteTime -Descending |
  Select-Object -Skip 14 |
  Remove-Item -Force -ErrorAction SilentlyContinue
