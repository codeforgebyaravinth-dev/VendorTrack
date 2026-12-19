#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

$ScriptDir   = Split-Path -Parent $MyInvocation.MyCommand.Path
$DeployDir   = Split-Path -Parent $ScriptDir
$RootDir     = Split-Path -Parent $DeployDir
$BackendDir  = Join-Path $RootDir 'backend'
$WebDir      = Join-Path $RootDir 'web'
$RuntimeDir  = Join-Path $RootDir 'runtime'
$DataDir     = Join-Path $RootDir 'data'
$PgDataDir   = Join-Path $DataDir 'postgres'
$RedisData   = Join-Path $DataDir 'redis'
$LogsDir     = Join-Path $DataDir 'logs'
$PidsDir     = Join-Path $DataDir 'pids'

New-Item -ItemType Directory -Force -Path $LogsDir, $PidsDir | Out-Null

$NodeExe     = (Get-ChildItem -Path (Join-Path $RuntimeDir 'node') -Filter 'node.exe' -Recurse | Select-Object -First 1).FullName
$PostgresExe = (Get-ChildItem -Path (Join-Path $RuntimeDir 'postgres') -Filter 'postgres.exe' -Recurse | Select-Object -First 1).FullName
$PgBinDir    = Split-Path -Parent $PostgresExe
$RedisExe    = (Get-ChildItem -Path (Join-Path $RuntimeDir 'redis') -Filter 'redis-server.exe' -Recurse | Select-Object -First 1).FullName
$CentExe     = (Get-ChildItem -Path (Join-Path $RuntimeDir 'centrifugo') -Filter 'centrifugo.exe' -Recurse | Select-Object -First 1).FullName

$NodeBinDir  = Split-Path -Parent $NodeExe
$env:Path    = "$NodeBinDir;$PgBinDir;$env:Path"

function Start-BgProcess([string]$Name, [string]$Exe, [string]$ArgLine, [string]$WorkDir, [hashtable]$ExtraEnv = @{}) {
  $pidFile = Join-Path $PidsDir "$Name.pid"
  if (Test-Path $pidFile) {
    $oldPid = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($oldPid -and (Get-Process -Id ([int]$oldPid) -ErrorAction SilentlyContinue)) {
      Write-Host "  Already running: $Name (PID $oldPid)" -ForegroundColor Gray
      return
    }
  }

  $outLog = Join-Path $LogsDir "$Name.out.log"
  $errLog = Join-Path $LogsDir "$Name.err.log"

  $saved = @{}
  foreach ($k in $ExtraEnv.Keys) {
    $saved[$k] = [Environment]::GetEnvironmentVariable($k, 'Process')
    [Environment]::SetEnvironmentVariable($k, $ExtraEnv[$k], 'Process')
  }
  try {
    $proc = Start-Process -FilePath $Exe -ArgumentList $ArgLine -WorkingDirectory $WorkDir `
      -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
    Set-Content -Path $pidFile -Value $proc.Id -Encoding ASCII
    Write-Host "  Started: $Name (PID $($proc.Id))" -ForegroundColor Green
  } finally {
    foreach ($k in $ExtraEnv.Keys) {
      [Environment]::SetEnvironmentVariable($k, $saved[$k], 'Process')
    }
  }
}

Start-BgProcess 'VendorTrack-Postgres' $PostgresExe "-D `"$PgDataDir`"" $PgBinDir
Start-Sleep -Seconds 2
Start-BgProcess 'VendorTrack-Redis' $RedisExe "`"$(Join-Path $RedisData 'redis.conf')`"" $RedisData
Start-BgProcess 'VendorTrack-Centrifugo' $CentExe "-c `"$(Join-Path $ScriptDir 'native-centrifugo.json')`"" $ScriptDir
Start-Sleep -Seconds 2

$BackendMain = Join-Path $BackendDir 'dist\main.js'
$NextBin     = Join-Path $WebDir 'node_modules\next\dist\bin\next'

Start-BgProcess 'VendorTrack-API' $NodeExe "`"$BackendMain`"" $BackendDir
Start-Sleep -Seconds 2
Start-BgProcess 'VendorTrack-Web' $NodeExe "`"$NextBin`" start -p 3000 -H 0.0.0.0" $WebDir @{
  NODE_ENV = 'production'
  INTERNAL_API_ORIGIN = 'http://127.0.0.1:3001'
}
