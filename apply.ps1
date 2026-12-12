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
$disabled = Join-Path $resources 'app.asar.disabled'
$unpacked = Join-Path $resources 'app.asar.unpacked'
$appTree = Join-Path $resources 'app'
if (-not (Test-Path $dictPath)) { Fail "Dictionary not found: $dictPath" }

$asarTool = Get-Command asar -ErrorAction SilentlyContinue
if (-not $asarTool) {
  Fail "asar CLI is missing. Install it once: npm install -g @electron/asar"
}

# Already patched: re-apply from the kept original asar.
$alreadyPatched = $false
if (-not (Test-Path $asar)) {
  if (Test-Path $disabled) {
    $asar = $disabled
    $alreadyPatched = $true
  } else {
    Fail "app.asar not found in $resources"
  }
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

$map = [System.Collections.Hashtable]::new([System.StringComparer]::Ordinal)
$dictPaths = @($dictPath, (Join-Path $scriptDir 'strings\ru.case.json'))
foreach ($path in $dictPaths) {
  if (-not (Test-Path $path)) { continue }
  $dict = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8) | ConvertFrom-Json
  foreach ($p in $dict.PSObject.Properties) { $map[$p.Name] = [string]$p.Value }
}
$alternation = ($map.Keys | Sort-Object Length -Descending | ForEach-Object { [regex]::Escape($_) }) -join '|'
# One pass per file: a quoted dictionary key, replaced with its translation.
$pattern = New-Object System.Text.RegularExpressions.Regex ('(["' + [char]39 + '`])(' + $alternation + ')\1')
$evaluator = [System.Text.RegularExpressions.MatchEvaluator] {
  param($m)
  $key = $m.Groups[2].Value
  if ($map.ContainsKey($key)) { return $m.Groups[1].Value + $map[$key] + $m.Groups[1].Value }
  return $m.Value
}

# Whole code fragments that are not plain quoted strings (template literals with
# interpolation). Exact match only; a version change simply applies none.
$fragPath = Join-Path $scriptDir 'strings\fragments.json'
$fragments = @()
if (Test-Path $fragPath) {
  $fragDict = [IO.File]::ReadAllText($fragPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
  foreach ($p in $fragDict.PSObject.Properties) { $fragments += ,@($p.Name, [string]$p.Value) }
}

$assets = Join-Path $tmp 'node_modules\room-runtime\app\dist\assets'
if (-not (Test-Path $assets)) { Fail "Renderer assets not found in the asar." }

$changed = 0
$brRemoved = 0
function Patch-One([System.IO.FileInfo]$file) {
  $text = [IO.File]::ReadAllText($file.FullName, [Text.Encoding]::UTF8)
  $original = $text
  $text = $pattern.Replace($text, $evaluator)
  foreach ($fragment in $fragments) {
    if ($text.Contains($fragment[0])) { $text = $text.Replace($fragment[0], $fragment[1]) }
  }
  if ($text -eq $original) { return }
  [IO.File]::WriteAllText($file.FullName, $text, $utf8)
  $br = Join-Path $file.DirectoryName ($file.Name + '.br')
  if (Test-Path $br) { Remove-Item $br -Force; $script:brRemoved++ }
  $script:changed++
}

foreach ($file in Get-ChildItem $assets -File -Filter *.js) { Patch-One $file }

# Plugin frontends ship outside the renderer assets; their screens are UI too.
$plugins = Join-Path $tmp 'node_modules\room-runtime\server\dist\builtin-plugins'
if (Test-Path $plugins) {
  foreach ($file in Get-ChildItem $plugins -Recurse -File -Filter 'app.js') { Patch-One $file }
  # The Loops catalog (template names and descriptions) lives in the plugin server.
  $loopsServer = Join-Path $plugins 'automations\dist\server.js'
  if (Test-Path $loopsServer) { Patch-One (Get-Item $loopsServer) }
}

if ($changed -eq 0) { Fail "No strings replaced. The app version may differ from the dictionary." }
Write-Host "Patched $changed bundles, removed $brRemoved precompressed copies."

Write-Host "Switching the app to the patched directory..."
if (Test-Path $appTree) { Remove-Item $appTree -Recurse -Force }
Copy-Item $tmp $appTree -Recurse -Force
if (-not $alreadyPatched) {
  if (Test-Path $disabled) { Remove-Item $disabled -Force }
  Move-Item $asar $disabled -Force
}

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
