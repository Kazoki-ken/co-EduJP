param([ValidateSet('Start','Stop','Status')][string]$Action='Status')
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$bin=Join-Path $env:LOCALAPPDATA 'Programs/PostgreSQL16/pgsql/bin'
$data=Join-Path $repo '.tmp/postgres16-data'
if (!(Test-Path "$bin/pg_ctl.exe")) {throw 'Install PostgreSQL with setup-dev.ps1 -Stage Database first'}
if ($Action -eq 'Stop') { & "$bin/pg_ctl.exe" -D $data stop -m fast; return }
if ($Action -eq 'Status') { & "$bin/pg_ctl.exe" -D $data status; return }
# Credentials stay private and are read only from the local development .env.
$dotenv=Get-Content (Join-Path $repo 'apps/backend/.env') -Raw
$m=[regex]::Match($dotenv,'(?m)^DATABASE_URL\s*=\s*["'']?([^\r\n"'']+)')
if (!$m.Success) {throw 'DATABASE_URL missing'}
$url=[uri]$m.Groups[1].Value
if ($url.Host -notin 'localhost','127.0.0.1','::1') {throw 'Refusing to initialize a non-local database'}
$port=if ($url.Port -gt 0) {$url.Port} else {5432}
$info=$url.UserInfo -split ':',2
$user=[uri]::UnescapeDataString($info[0])
$pass=[uri]::UnescapeDataString($info[1])
$db=$url.AbsolutePath.TrimStart('/')
if ($user -notmatch '^[a-zA-Z_][a-zA-Z0-9_]*$' -or $db -notmatch '^[a-zA-Z_][a-zA-Z0-9_]*$') {throw 'Unexpected database/user name'}
if (!(Test-Path "$data/PG_VERSION")) {
 if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {throw "Port $port occupied"}
 $pwfile=Join-Path $repo '.tmp/windows-setup/postgres-init-password.tmp'
 [IO.File]::WriteAllText($pwfile,$pass,[Text.UTF8Encoding]::new($false))
 try {
  & "$bin/initdb.exe" -D $data -U $user "--pwfile=$pwfile" --auth=scram-sha-256 --encoding=UTF8 --locale=C
  if ($LASTEXITCODE -ne 0) {throw 'initdb failed'}
 } finally {Remove-Item -LiteralPath $pwfile -ErrorAction SilentlyContinue}
 Add-Content "$data/postgresql.conf" "`nlisten_addresses = 'localhost'`nport = $port"
}
& "$bin/pg_ctl.exe" -D $data status *> $null
if ($LASTEXITCODE -ne 0) {
 & "$bin/pg_ctl.exe" -D $data -l (Join-Path $repo '.tmp/postgres16.log') -w start
 if ($LASTEXITCODE -ne 0) {throw 'PostgreSQL start failed'}
}
$env:PGPASSWORD=$pass
try {
 $exists=& "$bin/psql.exe" -h localhost -p $port -U $user -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='$db'"
 if ($LASTEXITCODE -ne 0) {throw 'Local PostgreSQL authentication failed'}
 if ($exists -ne '1') {
  & "$bin/createdb.exe" -h localhost -p $port -U $user --encoding=UTF8 $db
  if ($LASTEXITCODE -ne 0) {throw 'createdb failed'}
 }
 & "$bin/psql.exe" -h localhost -p $port -U $user -d $db -c 'SELECT version(), current_database();'
} finally {Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue}
