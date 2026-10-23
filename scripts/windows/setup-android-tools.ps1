$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$cache=Join-Path $repo '.tmp/windows-setup'
$sdk=Join-Path $repo '.tmp/android-build/sdk'
$env:JAVA_HOME=Join-Path $repo '.tmp/android-build/jdk/jdk-17.0.20.1+1'
$zip=Join-Path $cache 'commandlinetools-win-16111833_latest.zip'
if (!(Test-Path $zip)) { Invoke-WebRequest 'https://dl.google.com/android/repository/commandlinetools-win-16111833_latest.zip' -OutFile $zip }
if ((Get-FileHash $zip -Algorithm SHA1).Hash -ne '57d04f2d75eb8e8fffc5000a987e5de4b5a63e9d') {throw 'Google Android tools checksum mismatch'}
Expand-Archive $zip -DestinationPath (Join-Path $cache 'android-cli') -Force
$destination=Join-Path $sdk 'cmdline-tools/latest'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
Copy-Item (Join-Path $cache 'android-cli/cmdline-tools/*') -Destination $destination -Recurse -Force
$entry=Join-Path $destination 'bin'
$userPath=[Environment]::GetEnvironmentVariable('Path','User')
if ($entry -notin ($userPath -split ';')) { [Environment]::SetEnvironmentVariable('Path',($userPath+';'+$entry),'User') }
$env:ANDROID_HOME=$sdk
$env:ANDROID_USER_HOME=Join-Path $repo '.tmp/android-build/android-user-home'
& (Join-Path $entry 'sdkmanager.bat') --list_installed
if ($LASTEXITCODE -ne 0) {throw 'SDK Manager verification failed'}
