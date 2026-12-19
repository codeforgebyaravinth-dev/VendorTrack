#Requires -Version 5.1
param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile
)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path $BackupFile)) { throw "Backup archive not found: $BackupFile" }

$ScriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir  = Split-Path -Parent $ScriptDir
$RootDir    = Split-Path -Parent $DeployDir
$PsqlExe    = (Get-ChildItem -Path (Join-Path $RootDir 'runtime\postgres') -Filter 'psql.exe' -Recurse | Select-Object -First 1).FullName
$UploadsDir = Join-Path $RootDir 'data\uploads'
$Secrets    = Join-Path $ScriptDir 'native-secrets.env'

$pgPass = ''
Get-Content $Secrets | ForEach-Object { if ($_ -match '^PG_PASS=(.*)$') { $pgPass = $matches[1] } }

$stageDir = Join-Path $DeployDir "backups\restore_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
Expand-Archive -Path $BackupFile -DestinationPath $stageDir -Force

try {
  Stop-Service 'VendorTrack-Web', 'VendorTrack-API' -ErrorAction SilentlyContinue
  $sqlPath = Join-Path $stageDir 'database.sql'
  if (-not (Test-Path $sqlPath)) { throw "Invalid backup: missing database.sql" }

  $env:PGPASSWORD = $pgPass
  & $PsqlExe -h 127.0.0.1 -p 5432 -U vendortrack -d vendortrack -f $sqlPath
  if ($LASTEXITCODE -ne 0) { throw "Database restore failed" }

  $srcUploads = Join-Path $stageDir 'uploads'
  if (Test-Path $srcUploads) {
    if (Test-Path $UploadsDir) { Remove-Item $UploadsDir -Recurse -Force }
    Copy-Item -Path $srcUploads -Destination $UploadsDir -Recurse -Force
  }
  Start-Service 'VendorTrack-API', 'VendorTrack-Web'
  Write-Host "Restore completed cleanly!" -ForegroundColor Green
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item $stageDir -Recurse -Force -ErrorAction SilentlyContinue
}
