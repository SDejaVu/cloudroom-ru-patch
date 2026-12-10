# Restores the original Cloudroom app.asar and removes the patched directory.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File revert.ps1
#   powershell -ExecutionPolicy Bypass -File revert.ps1 -AppDir "D:\Apps\Cloudroom"

param(
  [string]$AppDir = (Join-Path $env:LOCALAPPDATA 'Programs\Cloudroom')
)

$ErrorActionPreference = 'Stop'
$resources = Join-Path $AppDir 'resources'
$appTree = Join-Path $resources 'app'
$disabled = Join-Path $resources 'app.asar.disabled'
$asar = Join-Path $resources 'app.asar'

Write-Host "Stopping Cloudroom..."
Get-Process Cloudroom -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3

if (Test-Path $appTree) {
  Write-Host "Removing the patched directory..."
  Remove-Item $appTree -Recurse -Force
}

if (Test-Path $disabled) {
  Write-Host "Restoring app.asar..."
  Move-Item $disabled $asar -Force
} elseif (-not (Test-Path $asar)) {
  Write-Host "Nothing to restore: app.asar is missing and no disabled copy exists." -ForegroundColor Yellow
}

foreach ($profile in @((Join-Path $env:APPDATA 'Cloudroom'), (Join-Path $env:APPDATA 'cloudroom'))) {
  foreach ($cache in @('Cache', 'Code Cache', 'GPUCache')) {
    $path = Join-Path $profile $cache
    if (Test-Path $path) { Remove-Item $path -Recurse -Force -ErrorAction SilentlyContinue }
  }
}

Write-Host "Done. Cloudroom is back to English." -ForegroundColor Green
