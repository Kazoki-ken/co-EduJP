param(
  [string]$PostgresBin = 'C:/Users/Kazoki/AppData/Local/Programs/PostgreSQL16/pgsql/bin',
  [string]$SourceDatabase = 'course_preview_20261015'
)
$ErrorActionPreference = 'Stop'
if ($SourceDatabase -notmatch '^course_preview_\d{8}$') { throw 'Only the isolated local course preview database is allowed.' }
$taskRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$taskOutput = Join-Path $taskRoot 'artifacts/course-platform/backup'
New-Item -ItemType Directory -Force -Path $taskOutput | Out-Null
$taskStamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$taskRestore = "course_restore_$taskStamp"
$taskDump = Join-Path $taskOutput "$SourceDatabase-$taskStamp.dump"
$taskArgs = @('-h', '127.0.0.1', '-p', '5439', '-U', 'course_test')
& (Join-Path $PostgresBin 'pg_dump.exe') @taskArgs -Fc --no-owner --no-acl -f $taskDump $SourceDatabase
if ($LASTEXITCODE -ne 0) { throw 'Local pg_dump failed.' }
& (Join-Path $PostgresBin 'createdb.exe') @taskArgs $taskRestore
if ($LASTEXITCODE -ne 0) { throw 'Local restore database creation failed.' }
& (Join-Path $PostgresBin 'pg_restore.exe') @taskArgs --exit-on-error --no-owner --no-acl -d $taskRestore $taskDump
if ($LASTEXITCODE -ne 0) { throw 'Local pg_restore failed.' }
$taskSql = 'SELECT json_build_object(''courses'',(SELECT count(*) FROM courses),''lessons'',(SELECT count(*) FROM course_lessons),''releases'',(SELECT count(*) FROM course_releases),''users'',(SELECT count(*) FROM users),''media'',(SELECT count(*) FROM course_media_assets),''lesson_versions'',(SELECT md5(string_agg(id || draft_version::text || coalesce(published_version::text,''''),'''' ORDER BY id)) FROM course_lessons));'
$taskSource = & (Join-Path $PostgresBin 'psql.exe') @taskArgs -d $SourceDatabase -At -v ON_ERROR_STOP=1 -c $taskSql
if ($LASTEXITCODE -ne 0) { throw 'Source verification failed.' }
$taskRestored = & (Join-Path $PostgresBin 'psql.exe') @taskArgs -d $taskRestore -At -v ON_ERROR_STOP=1 -c $taskSql
if ($LASTEXITCODE -ne 0 -or $taskSource -ne $taskRestored) { throw 'Restored data does not match the source.' }
$taskResult = [ordered]@{ passed = $true; testedAt = (Get-Date).ToString('o'); host = '127.0.0.1:5439'; sourceDatabase = $SourceDatabase; restoredDatabase = $taskRestore; dump = $taskDump; sha256 = (Get-FileHash -LiteralPath $taskDump -Algorithm SHA256).Hash; verification = ($taskRestored | ConvertFrom-Json); scope = 'Isolated local database only; production backup/restore is still required before deployment.' }
$taskReport = Join-Path $taskOutput 'latest-result.json'
$taskResult | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $taskReport -Encoding utf8
$taskResult | ConvertTo-Json -Depth 5
