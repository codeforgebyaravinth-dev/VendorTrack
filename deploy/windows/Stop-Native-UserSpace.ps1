#Requires -Version 5.1
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir = Split-Path -Parent $ScriptDir
$RootDir   = Split-Path -Parent $DeployDir
$PidsDir   = Join-Path $RootDir 'data\pids'

$names = @('VendorTrack-Web', 'VendorTrack-API', 'VendorTrack-Centrifugo', 'VendorTrack-Redis', 'VendorTrack-Postgres')
foreach ($n in $names) {
  $pidFile = Join-Path $PidsDir "$n.pid"
  if (Test-Path $pidFile) {
    $raw = Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($raw) {
      $p = Get-Process -Id ([int]$raw) -ErrorAction SilentlyContinue
      if ($p) {
        Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
        Write-Host "  Stopped $n (PID $($p.Id))" -ForegroundColor Yellow
      }
    }
    Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
  }
}
