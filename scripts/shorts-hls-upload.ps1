<#
.SYNOPSIS
  Encodes a video to HLS and uploads it to the R2 bucket behind the
  edujp-video Worker, ready to use as an "R2" short in the admin studio.

.EXAMPLE
  ./scripts/shorts-hls-upload.ps1 -Source C:\videos\konbini.mp4 -Folder shorts/konbini-01
  # then in the studio: provider R2, folder "shorts/konbini-01",
  # thumbnail "<SHORTS_HLS_BASE>/shorts/konbini-01/poster.jpg"

.NOTES
  Needs ffmpeg on PATH and `pnpm dlx wrangler@4 login` done once (Cloudflare
  account with R2 enabled). -EncodeOnly skips the upload.
#>
param(
  [Parameter(Mandatory)] [string] $Source,
  [Parameter(Mandatory)] [ValidatePattern('^[a-z0-9][a-z0-9/_-]{0,119}$')] [string] $Folder,
  [string] $Bucket = 'edujp-videos',
  [ValidateSet(480, 720, 1080)] [int] $ShortSide = 720,
  [switch] $EncodeOnly
)
$ErrorActionPreference = 'Stop'
if ($Folder.Contains('..') -or $Folder.EndsWith('/')) { throw "Folder must not contain '..' or end with '/'." }
if (-not (Test-Path -LiteralPath $Source)) { throw "Video not found: $Source" }
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { throw 'ffmpeg is not on PATH (winget install Gyan.FFmpeg).' }

$out = Join-Path ([IO.Path]::GetTempPath()) ("edujp-hls-" + ($Folder -replace '/', '_'))
if (Test-Path $out) { Remove-Item -Recurse -Force $out }
New-Item -ItemType Directory -Path $out | Out-Null

# Shorter side -> $ShortSide (720x1280 for vertical, 1280x720 for wide), even sizes.
$scale = "scale='if(gt(iw,ih),-2,$ShortSide)':'if(gt(iw,ih),$ShortSide,-2)'"
$maxrate = @{ 480 = '1200k'; 720 = '2500k'; 1080 = '4500k' }[$ShortSide]

Write-Host "Encoding $Source -> HLS ($ShortSide p) in $out"
& ffmpeg -hide_banner -loglevel warning -stats -y -i $Source -vf $scale `
  -c:v libx264 -preset veryfast -profile:v main -crf 23 -maxrate $maxrate -bufsize $maxrate -pix_fmt yuv420p `
  -force_key_frames 'expr:gte(t,n_forced*2)' -sc_threshold 0 `
  -c:a aac -b:a 128k -ac 2 -ar 44100 `
  -hls_time 4 -hls_playlist_type vod -hls_segment_filename (Join-Path $out 'seg_%03d.ts') (Join-Path $out 'index.m3u8')
if ($LASTEXITCODE) { throw "ffmpeg failed ($LASTEXITCODE)" }
& ffmpeg -hide_banner -loglevel error -y -ss 1 -i $Source -frames:v 1 -vf $scale -q:v 3 (Join-Path $out 'poster.jpg')
if ($LASTEXITCODE) { throw "ffmpeg poster failed ($LASTEXITCODE)" }

$files = Get-ChildItem $out -File
Write-Host ("{0} files, {1:N1} MB" -f $files.Count, (($files | Measure-Object Length -Sum).Sum / 1MB))
if ($EncodeOnly) { Write-Host "Encode only: files left in $out"; return }

$types = @{ '.m3u8' = 'application/vnd.apple.mpegurl'; '.ts' = 'video/mp2t'; '.jpg' = 'image/jpeg' }
# Segments and poster first, playlist last: the playlist never points at a missing segment.
$ordered = @($files | Where-Object Extension -ne '.m3u8') + @($files | Where-Object Extension -eq '.m3u8')
foreach ($file in $ordered) {
  $key = "$Bucket/$Folder/$($file.Name)"
  Write-Host "PUT $key"
  & pnpm dlx wrangler@4 r2 object put $key --file $file.FullName --content-type $types[$file.Extension] --remote
  if ($LASTEXITCODE) { throw "Upload failed for $key" }
}
Remove-Item -Recurse -Force $out
Write-Host "Done. Playlist: <SHORTS_HLS_BASE>/$Folder/index.m3u8"
