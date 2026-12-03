@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title School Game Hub - HOST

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
  echo Extract ALL files into portable-node, then double-click HOST.bat again.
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

REM Shared school gate key (after sign in / sign up)
if not defined GATE_PASSWORD set "GATE_PASSWORD=StJames"
set "PORT=3847"

echo.
echo ==============================================
echo   SCHOOL GAME HUB - HOSTING
echo ==============================================
echo   On this laptop:  http://localhost:%PORT%
echo   Gate password:   %GATE_PASSWORD%
echo.
echo   Friends on same Wi-Fi / hotspot:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
  for /f "tokens=*" %%b in ("%%a") do echo   http://%%b:%PORT%
)
echo.
echo   Forgotten passwords: open folder
echo   passwords-usernames\accounts.txt
echo.
echo   Leave this window OPEN while people play.
echo ==============================================
echo.

start "" "http://localhost:%PORT%"
call "%NODE_DIR%npx.cmd" --yes tsx server/index.ts
goto :eof

:fail
echo.
echo Setup failed. Fix the error above, then run HOST.bat again.
pause
exit /b 1
