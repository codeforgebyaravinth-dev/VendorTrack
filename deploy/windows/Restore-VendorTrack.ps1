#Requires -Version 5.1
param(
  [Parameter(Mandatory=$true)]
  [string]$ArchivePath
)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path $ArchivePath)) {
  throw "Backup archive not found: $ArchivePath"
}

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir = Split-Path -Parent $ScriptDir
$pgUser = 'vendortrack'
$pgDb = 'vendortrack'
$envFile = Join-Path $DeployDir '.env'
if (Test-Path $envFile) {
  Get-Content $envFile | ForEach-Object {
    if ($_ -match '^POSTGRES_USER=(.+)$') { $pgUser = $Matches[1].Trim() }
    if ($_ -match '^POSTGRES_DB=(.+)$') { $pgDb = $Matches[1].Trim() }
  }
}

$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("vt_restore_" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null

try {
  Write-Host "[1/4] Extracting archive..." -ForegroundColor Cyan
  tar -xzf "$ArchivePath" -C "$tmpDir"
  $extracted = Get-ChildItem -Path $tmpDir -Directory | Select-Object -First 1
  if (-not $extracted) {
    throw "Archive appears empty or invalid."
  }

  $extractedPath = $extracted.FullName
  Write-Host "[2/4] Restoring MinIO uploaded photos & files..." -ForegroundColor Cyan
  docker run --rm -v vendortrack_minio_data:/target -v "${extractedPath}:/backup:ro" alpine:3.20 sh -c "rm -rf /target/* && tar -xzf /backup/minio_data.tar.gz -C /target"
  if ($LASTEXITCODE -ne 0) {
    throw "MinIO restore failed."
  }

  Write-Host "[3/4] Restoring PostgreSQL database..." -ForegroundColor Cyan
  $dumpPath = Join-Path $extractedPath 'database.dump'
  cmd /c "docker exec -i vendortrack-postgres pg_restore -U $pgUser -d $pgDb --clean --if-exists --no-owner < `"$dumpPath`""

  Write-Host "[4/4] Restarting API server cleanly..." -ForegroundColor Cyan
  Push-Location $DeployDir
  docker compose restart api
  Pop-Location

  Write-Host "`nRestore completed successfully!" -ForegroundColor Green
} finally {
  Remove-Item -Recurse -Force $tmpDir -ErrorAction SilentlyContinue
}
