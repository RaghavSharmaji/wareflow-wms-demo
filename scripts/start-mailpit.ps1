param([switch]$Stop)
$ErrorActionPreference = 'Stop'
$mailpitPath = Join-Path $PSScriptRoot '..\.local-dev\mailpit\mailpit.exe'
$resolvedMailpitPath = [System.IO.Path]::GetFullPath($mailpitPath)
$databasePath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\.local-dev\mailpit\mailpit.db'))

if ($Stop) {
  $localDirectory = [System.IO.Path]::GetFullPath((Split-Path -Parent $resolvedMailpitPath))
  $stopped = 0
  Get-Process -Name 'mailpit' -ErrorAction SilentlyContinue | Where-Object {
    $_.Path -and [System.IO.Path]::GetFullPath($_.Path).StartsWith($localDirectory, [System.StringComparison]::OrdinalIgnoreCase)
  } | ForEach-Object { Stop-Process -Id $_.Id; $stopped += 1 }
  Write-Output "Stopped $stopped project-local Mailpit process(es)."
  exit 0
}

if (-not (Test-Path -LiteralPath $resolvedMailpitPath -PathType Leaf)) {
  throw "Mailpit is not installed at $resolvedMailpitPath. See docs/MAILPIT_LOCAL_SETUP.md for the verified local setup."
}
foreach ($port in 8025, 1025) {
  $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  if ($listener) { throw "Port $port is already in use. Stop the local service using it before starting Mailpit." }
}

$databaseArgument = '"' + $databasePath + '"'
$stdoutPath = Join-Path (Split-Path -Parent $resolvedMailpitPath) 'mailpit.stdout.log'
$stderrPath = Join-Path (Split-Path -Parent $resolvedMailpitPath) 'mailpit.stderr.log'
$process = Start-Process -FilePath $resolvedMailpitPath -ArgumentList @('--listen', '127.0.0.1:8025', '--smtp', '127.0.0.1:1025', '--allowed-hosts', '127.0.0.1,localhost', '--max-message-size', '5', '--database', $databaseArgument) -WorkingDirectory (Split-Path -Parent $resolvedMailpitPath) -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
Start-Sleep -Milliseconds 500
if ($process.HasExited) {
  $details = Get-Content -LiteralPath $stderrPath -ErrorAction SilentlyContinue | Out-String
  throw "Mailpit exited during startup. $details"
}
$deadline = (Get-Date).AddSeconds(10)
do {
  Start-Sleep -Milliseconds 250
  $ready = Get-NetTCPConnection -State Listen -LocalPort 8025 -ErrorAction SilentlyContinue
} until ($ready -or (Get-Date) -ge $deadline)
if (-not $ready) { throw 'Mailpit did not start on 127.0.0.1:8025.' }
Write-Output 'Mailpit is running locally. Inbox: http://127.0.0.1:8025'
