@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title School Game Hub - PUBLIC (home laptop)

set "NODE_EXE="
if exist "%~dp0portable-node\node.exe" set "NODE_EXE=%~dp0portable-node\node.exe"
if not defined NODE_EXE if exist "%LOCALAPPDATA%\node-portable\node-v22.20.0-win-x64\node.exe" set "NODE_EXE=%LOCALAPPDATA%\node-portable\node-v22.20.0-win-x64\node.exe"
if not defined NODE_EXE (
  where node >nul 2>nul && for /f "delims=" %%i in ('where node') do (
    set "NODE_EXE=%%i"
    goto :have_node
  )
)

:have_node
if not defined NODE_EXE (
  echo.
  echo Node.js was not found.
  echo Put Node here:  %~dp0portable-node\node.exe
  echo Download zip: https://nodejs.org/dist/v22.20.0/node-v22.20.0-win-x64.zip
  echo Extract ALL files into portable-node, then double-click HOST-PUBLIC.bat again.
  echo.
  pause
  exit /b 1
)

for %%I in ("%NODE_EXE%") do set "NODE_DIR=%%~dpI"
set "PATH=%NODE_DIR%;%PATH%"

if not exist "passwords-usernames\" mkdir "passwords-usernames" >nul 2>nul

if not exist "node_modules\" (
  echo Installing server packages...
  call "%NODE_DIR%npm.cmd" install --ignore-scripts
  if errorlevel 1 goto :fail
)
if not exist "client\node_modules\" (
  echo Installing client packages...
  pushd client
  call "%NODE_DIR%npm.cmd" install
  if errorlevel 1 (
    popd
    goto :fail
  )
  popd
)
if not exist "public\index.html" (
  echo Building UI...
  call "%NODE_DIR%npm.cmd" run build --prefix client
  if errorlevel 1 goto :fail
)

if not defined GATE_PASSWORD set "GATE_PASSWORD=StJames"
set "PORT=3847"

echo.
echo ==============================================
echo   SCHOOL GAME HUB - PUBLIC FROM HOME
echo ==============================================
echo   Starts the hub on this laptop, then opens
echo   a public https link for other networks.
echo.
echo   Gate password:  %GATE_PASSWORD%
echo   Leave BOTH windows open while people play.
echo ==============================================
echo.

REM Hub in its own window so this one can show the share URL
start "School Game Hub - server" /min cmd /c "cd /d ""%~dp0"" && set GATE_PASSWORD=%GATE_PASSWORD%&& set PORT=%PORT%&& ""%NODE_DIR%npx.cmd"" --yes tsx server/index.ts & pause"

echo Waiting for hub on port %PORT%...
set /a _tries=0
:wait_health
set /a _tries+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:%PORT%/api/health' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto :share
if %_tries% GEQ 45 (
  echo Hub did not start in time. Check the minimized "School Game Hub - server" window.
  pause
  exit /b 1
)
timeout /t 1 /nobreak >nul
goto :wait_health

:share
echo Hub is up. Opening public tunnel...
echo.
echo Tip: school WiFi often blocks Cloudflare. This tries ngrok, then Cloudflare, then localtunnel.
echo Optional: install ngrok from https://ngrok.com/download and put it on PATH.
echo.

call "%NODE_DIR%node.exe" "%~dp0scripts\share-from-home.mjs"
set "EC=%ERRORLEVEL%"
echo.
if not "%EC%"=="0" (
  echo Tunnel failed. Hub may still be running locally on http://localhost:%PORT%
  echo Fix the tunnel, then run HOST-PUBLIC.bat again.
)
echo.
pause
exit /b %EC%

:fail
echo.
echo Setup failed. Fix the error above, then run HOST-PUBLIC.bat again.
pause
exit /b 1
