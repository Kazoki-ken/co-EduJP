param([ValidateSet('Tools','Database','Extensions','All')][string]$Stage='All')
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$downloads=Join-Path $repo '.tmp/windows-setup'
$programs=Join-Path $env:LOCALAPPDATA 'Programs'
New-Item -ItemType Directory -Force -Path $downloads | Out-Null
function Download-Verified($Url,$File,$Hash) {
 if (!(Test-Path -LiteralPath $File)) { Write-Host "Downloading $(Split-Path $File -Leaf)..."; if ($PSVersionTable.PSVersion.Major -ge 6) { Invoke-WebRequest $Url -SslProtocol Tls12 -OutFile $File } else { [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest $Url -OutFile $File } }
 if ($Hash -and (Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash -ne $Hash) { throw "SHA256 mismatch: $File" }
}
function Add-UserPath([string[]]$Entries) {
 $existing=[Environment]::GetEnvironmentVariable('Path','User')
 $parts=@($Entries)+@($existing -split ';' | Where-Object {$_ -and $_ -notin $Entries})
 [Environment]::SetEnvironmentVariable('Path',($parts -join ';'),'User')
 $env:Path=($Entries -join ';')+';'+$env:Path
}
function Run-Installer($File,$Arguments) {
 $p=Start-Process -FilePath $File -ArgumentList $Arguments -WindowStyle Hidden -Wait -PassThru
 if ($p.ExitCode -notin 0,3010) { throw "Installer failed: $File ($($p.ExitCode))" }
}
if ($Stage -in 'Tools','All') {
 $version='v24.21.0'
 $name="node-$version-win-x64.zip"
 $nodeDir=Join-Path $programs "NodeJS/node-$version-win-x64"
 if (!(Test-Path "$nodeDir/node.exe")) {
  $sums=(Invoke-WebRequest "https://nodejs.org/dist/$version/SHASUMS256.txt").Content
  $hash=($sums -split "`n" | Where-Object {$_ -match "\s+$([regex]::Escape($name))\s*$"}) -split '\s+' | Select-Object -First 1
  if (!$hash) {throw 'Official Node checksum not found'}
  $zip=Join-Path $downloads $name
  Download-Verified "https://nodejs.org/dist/$version/$name" $zip $hash
  Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $programs 'NodeJS') -Force
 }
 Add-UserPath @($nodeDir,(Join-Path $env:APPDATA 'npm'))
 & "$nodeDir/node.exe" --version
 & "$nodeDir/npm.cmd" install --global pnpm@10.33.4 --no-audit --no-fund
 if ($LASTEXITCODE -ne 0) {throw 'pnpm install failed'}
 $gitDir=Join-Path $programs 'Git'
 if (!(Test-Path "$gitDir/cmd/git.exe")) {
  $file=Join-Path $downloads 'Git-2.56.0-64-bit.exe'
  Download-Verified 'https://github.com/git-for-windows/git/releases/download/v2.56.0.windows.1/Git-2.56.0-64-bit.exe' $file 'bfe94e7b419b16eee9fecbd1253a98e3d4f49ba8f029630549052278ffe286a6'
  Run-Installer $file @('/CURRENTUSER','/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',("/DIR="+[char]34+$gitDir+[char]34),'/o:PathOption=Cmd','/o:DefaultBranchOption=main')
 }
 $codeDir=Join-Path $programs 'Microsoft VS Code'
 if (!(Test-Path "$codeDir/Code.exe")) {
  $file=Join-Path $downloads 'VSCodeUserSetup-x64-1.140.0.exe'
  Download-Verified 'https://vscode.download.prss.microsoft.com/dbazure/download/stable/07f806f999227108933c2e30515b26eecc1fda74/VSCodeUserSetup-x64-1.140.0.exe' $file 'b66449d7acf503f556b5a50593717b0092f48df1f62ce38a7dba5b93da0b425e'
  Run-Installer $file @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',("/DIR="+[char]34+$codeDir+[char]34),'/MERGETASKS=addcontextmenufiles,addcontextmenufolders,addtopath,!runcode')
 }
 $jdk=Join-Path $repo '.tmp/android-build/jdk/jdk-17.0.20.1+1'
 $sdk=Join-Path $repo '.tmp/android-build/sdk'
 if (!(Test-Path "$jdk/bin/java.exe") -or !(Test-Path "$sdk/platform-tools/adb.exe")) {throw 'Retained JDK/SDK missing'}
 foreach ($setting in @{JAVA_HOME=$jdk;ANDROID_HOME=$sdk}.GetEnumerator()) {
  [Environment]::SetEnvironmentVariable($setting.Key,$setting.Value,'User')
  Set-Item "Env:$($setting.Key)" $setting.Value
 }
 Add-UserPath @($nodeDir,(Join-Path $env:APPDATA 'npm'),"$gitDir/cmd","$codeDir/bin","$jdk/bin","$sdk/platform-tools")
 & "$gitDir/cmd/git.exe" --version
 & "$jdk/bin/java.exe" -version
 & "$sdk/platform-tools/adb.exe" version
 Write-Host 'Windows tools installed and user PATH configured.'
}
if ($Stage -in 'Database','All') {
 $pgDir=Join-Path $programs 'PostgreSQL16'
 if (!(Test-Path "$pgDir/pgsql/bin/pg_ctl.exe")) {
  $zip=Join-Path $downloads 'postgresql-16.15-windows-x64-binaries.zip'
  Download-Verified 'https://get.enterprisedb.com/postgresql/postgresql-16.15-3-windows-x64-binaries.zip' $zip $null
  Expand-Archive -LiteralPath $zip -DestinationPath $pgDir -Force
 }
 Add-UserPath @("$pgDir/pgsql/bin")
 & "$pgDir/pgsql/bin/postgres.exe" --version
 if ($LASTEXITCODE -ne 0) {throw 'PostgreSQL binaries failed to run'}
 & (Join-Path $PSScriptRoot 'local-db.ps1') -Action Start
}
if ($Stage -in 'Extensions','All') {
 $code=Join-Path $programs 'Microsoft VS Code/bin/code.cmd'
 foreach ($id in @('dbaeumer.vscode-eslint','esbenp.prettier-vscode','bradlc.vscode-tailwindcss','Prisma.prisma')) {
  & $code --install-extension $id
  if ($LASTEXITCODE -ne 0) {throw "Extension installation failed: $id"}
 }
 & $code --list-extensions --show-versions
}
