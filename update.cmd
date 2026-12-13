@echo off
rem Pull the latest dictionary and apply the Russian patch in one step.
setlocal
cd /d "%~dp0"

where git >nul 2>nul
if errorlevel 1 (
  echo Git not found. Install Git for Windows first.
  pause
  exit /b 1
)

echo Updating the patch repository...
git pull --ff-only
if errorlevel 1 (
  echo.
  echo git pull failed. Fix the repository state, then run update.cmd again.
  pause
  exit /b 1
)

echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0apply.ps1"
if errorlevel 1 (
  echo.
  echo Patch failed. See the messages above.
  pause
  exit /b 1
)

echo.
echo Done. Start Cloudroom as usual.
exit /b 0
