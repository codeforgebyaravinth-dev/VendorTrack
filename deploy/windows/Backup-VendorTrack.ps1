#Requires -Version 5.1
param(
  [string]$BackupRoot = ""
)
$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir = Split-Path -Parent $ScriptDir
if (-not $BackupRoot) {
  $BackupRoot = Join-Path $DeployDir 'backups'
}

# Read .env values if available
$pgUser = 'vendortrack'
$pgDb = 'vendortrack'
$envFile = Join-Path $DeployDir '.env'
if (Test-Path $envFile) {
  Get-Content $envFile | ForEach-Object {
    if ($_ -match '^POSTGRES_USER=(.+)$') { $pgUser = $Matches[1].Trim() }
    if ($_ -match '^POSTGRES_DB=(.+)$') { $pgDb = $Matches[1].Trim() }
  }
}

$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$workDir = Join-Path $BackupRoot "vendortrack_backup_$stamp"
$archivePath = Join-Path $BackupRoot "vendortrack_backup_$stamp.tar.gz"
New-Item -ItemType Directory -Force -Path $workDir | Out-Null

Write-Host "[1/3] Exporting PostgreSQL database..." -ForegroundColor Cyan
$dumpPath = Join-Path $workDir 'database.dump'
cmd /c "docker exec vendortrack-postgres pg_dump -U $pgUser -d $pgDb --clean --if-exists --format=custom > `"$dumpPath`""
if ($LASTEXITCODE -ne 0) {
  throw "PostgreSQL pg_dump failed."
}

Write-Host "[2/3] Exporting uploaded photos & files from MinIO..." -ForegroundColor Cyan
docker run --rm -v vendortrack_minio_data:/source:ro -v "${workDir}:/backup" alpine:3.20 tar -czf /backup/minio_data.tar.gz -C /source .
if ($LASTEXITCODE -ne 0) {
  throw "MinIO archive export failed."
}

Write-Host "[3/3] Packaging single portable backup archive..." -ForegroundColor Cyan
tar -czf "$archivePath" -C "$BackupRoot" "vendortrack_backup_$stamp"
Remove-Item -Recurse -Force $workDir

# Retain latest 14 backups to keep disk clean
Get-ChildItem -Path $BackupRoot -Filter "vendortrack_backup_*.tar.gz" |
  Sort-Object LastWriteTime -Descending |
  Select-Object -Skip 14 |
  Remove-Item -Force -ErrorAction SilentlyContinue

Write-Host "`nBackup complete: $archivePath" -ForegroundColor Green
