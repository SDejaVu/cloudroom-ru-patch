# Cloudroom Russian UI patch
#
# Patches the installed Cloudroom desktop app with a Russian dictionary by
# loading it from resources\app instead of the packed app.asar.
# Nothing is uploaded; everything happens on this computer.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File apply.ps1
#   powershell -ExecutionPolicy Bypass -File apply.ps1 -AppDir "D:\Apps\Cloudroom"

param(
  [string]$AppDir = (Join-Path $env:LOCALAPPDATA 'Programs\Cloudroom')
)

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$dictPath = Join-Path $scriptDir 'strings\ru.json'

function Fail($message) {
  Write-Host "ERROR: $message" -ForegroundColor Red
  exit 1
}

if (-not (Test-Path $AppDir)) { Fail "Cloudroom not found at $AppDir. Pass -AppDir." }
$resources = Join-Path $AppDir 'resources'
$asar = Join-Path $resources 'app.asar'
$unpacked = Join-Path $resources 'app.asar.unpacked'
$appTree = Join-Path $resources 'app'
if (-not (Test-Path $dictPath)) { Fail "Dictionary not found: $dictPath" }

$asarTool = Get-Command asar -ErrorAction SilentlyContinue
if (-not $asarTool) {
  Fail "asar CLI is missing. Install it once: npm install -g @electron/asar"
}

# Already patched: refresh the tree from the packed asar if the original is kept.
if (-not (Test-Path $asar)) {
  if (Test-Path (Join-Path $resources 'app.asar.disabled')) {
    Fail "App is already patched and the original asar is disabled. Run revert.ps1 first."
  }
  Fail "app.asar not found in $resources"
}

Write-Host "Stopping Cloudroom..."
Get-Process Cloudroom -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3

$tmp = Join-Path $env:TEMP ('cloudroom-ru-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp | Out-Null
Write-Host "Extracting app.asar to $tmp ..."
# asar exits non-zero when an entry lives in app.asar.unpacked; the files we
# need are still written, and the unpacked tree is merged below.
cmd /c "asar extract ""$asar"" ""$tmp"" 1>nul 2>nul"
if (-not (Test-Path (Join-Path $tmp 'package.json'))) { Fail "Extraction failed." }

if (Test-Path $unpacked) {
  Write-Host "Merging unpacked modules..."
  Copy-Item (Join-Path $unpacked '*') $tmp -Recurse -Force
}

$dict = [IO.File]::ReadAllText($dictPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
$pairs = @()
foreach ($p in $dict.PSObject.Properties) { $pairs += ,@($p.Name, $p.Value) }

$assets = Join-Path $tmp 'node_modules\room-runtime\app\dist\assets'
if (-not (Test-Path $assets)) { Fail "Renderer assets not found in the asar." }

$changed = 0
$brRemoved = 0
foreach ($file in Get-ChildItem $assets -File -Filter *.js) {
  $text = [IO.File]::ReadAllText($file.FullName, [Text.Encoding]::UTF8)
  $original = $text
  foreach ($pair in $pairs) {
    foreach ($quote in @([char]34, [char]39, [char]96)) {
      $needle = [string]$quote + $pair[0] + [string]$quote
      $replacement = [string]$quote + $pair[1] + [string]$quote
      $text = $text.Replace($needle, $replacement)
    }
  }
  if ($text -eq $original) { continue }
  [IO.File]::WriteAllText($file.FullName, $text, $utf8)
  $br = Join-Path $assets ($file.Name + '.br')
  if (Test-Path $br) { Remove-Item $br -Force; $brRemoved++ }
  $changed++
}

if ($changed -eq 0) { Fail "No strings replaced. The app version may differ from the dictionary." }
Write-Host "Patched $changed bundles, removed $brRemoved precompressed copies."

Write-Host "Switching the app to the patched directory..."
if (Test-Path $appTree) { Remove-Item $appTree -Recurse -Force }
Copy-Item $tmp $appTree -Recurse -Force
$disabled = Join-Path $resources 'app.asar.disabled'
if (Test-Path $disabled) { Remove-Item $disabled -Force }
Move-Item $asar $disabled -Force

Write-Host "Clearing Chromium cache..."
foreach ($profile in @((Join-Path $env:APPDATA 'Cloudroom'), (Join-Path $env:APPDATA 'cloudroom'))) {
  foreach ($cache in @('Cache', 'Code Cache', 'GPUCache')) {
    $path = Join-Path $profile $cache
    if (Test-Path $path) { Remove-Item $path -Recurse -Force -ErrorAction SilentlyContinue }
  }
}
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "Done. Start Cloudroom as usual." -ForegroundColor Green
Write-Host "Revert with: powershell -ExecutionPolicy Bypass -File revert.ps1"
