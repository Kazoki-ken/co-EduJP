$ErrorActionPreference = 'Stop'
$taskRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$taskReport = Join-Path $taskRoot 'artifacts/apple/testflight-launch.json'
$taskStartedAt = [DateTime]::UtcNow
$Host.UI.RawUI.WindowTitle = 'KitsuGO - Apple signing and TestFlight'
$env:NODE_USE_SYSTEM_CA = '1'
Set-Location -LiteralPath (Join-Path $taskRoot 'apps/expo-preview')
Write-Host 'KitsuGO: App Store signing and TestFlight upload' -ForegroundColor Cyan
Write-Host 'Enter your Apple password and verification code only in this terminal, never in chat.'
Write-Host 'Use your existing Apple Developer account and existing distribution certificate.'
Write-Host 'This uploads a beta to TestFlight; it does not release the app publicly.'
& npx.cmd eas-cli@latest build --platform ios --profile production-ios --auto-submit-with-profile production-ios --no-wait --message 'KitsuGO Apple purchases and TestFlight'
$taskExitCode = $LASTEXITCODE
$taskResult = [ordered]@{ checkedAt = [DateTime]::UtcNow.ToString('o'); startedAt = $taskStartedAt.ToString('o'); profile = 'production-ios'; exitCode = $taskExitCode; status = 'LAUNCH_FAILED'; buildId = $null }
if ($taskExitCode -eq 0) {
  $taskResult.status = 'QUEUED_WITH_AUTO_SUBMIT'
  try {
    $taskBuilds = (& npx.cmd eas-cli@latest build:list --platform ios --build-profile production-ios --limit 1 --json --non-interactive) | ConvertFrom-Json
    if ($LASTEXITCODE -eq 0 -and $taskBuilds.Count -gt 0 -and [DateTime]::Parse($taskBuilds[0].createdAt).ToUniversalTime() -ge $taskStartedAt) { $taskResult.buildId = $taskBuilds[0].id }
  } catch { Write-Host 'Build was queued; read its status in the Expo dashboard.' }
}
New-Item -ItemType Directory -Force -Path (Split-Path $taskReport) | Out-Null
$taskResult | ConvertTo-Json | Set-Content -LiteralPath $taskReport -Encoding utf8
if ($taskExitCode -eq 0) { Write-Host 'Build queued. TestFlight upload follows when EAS finishes. Return to Codex.' -ForegroundColor Green }
else { Write-Host 'Build not queued. Return to Codex with the error, without passwords or verification codes.' -ForegroundColor Yellow }
