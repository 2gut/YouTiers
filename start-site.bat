@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed or is missing from PATH.
  echo Install Node.js 22 or newer, then run this file again.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js with npm and try again.
  pause
  exit /b 1
)

for /f %%V in ('node -p "Number(process.versions.node.split('.')[0])"') do set NODE_MAJOR=%%V
if %NODE_MAJOR% LSS 22 (
  echo YouTiers requires Node.js 22 or newer. Detected Node.js %NODE_MAJOR%.
  echo Install Node.js 22 LTS or newer, then run this file again.
  pause
  exit /b 1
)

if not exist "node_modules\next" goto install_dependencies
if not exist "node_modules\better-sqlite3" goto install_dependencies
node -e "process.exit(require('./node_modules/better-sqlite3/package.json').version.startsWith('13.') ? 0 : 1)" >nul 2>&1
if errorlevel 1 goto install_dependencies
goto start_server

:install_dependencies
  echo Installing project dependencies. This may take a few minutes...
  call npm install --ignore-scripts
  if errorlevel 1 (
    echo Dependency installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )

:start_server

echo Starting YouTiers at http://localhost:3000 ...
start "YouTiers development server" /D "%~dp0" cmd /k "npm run dev -- --port 3000"

set /a attempts=0
:wait_for_server
curl.exe -fsS --max-time 2 http://127.0.0.1:3000/ >nul 2>&1
if not errorlevel 1 goto open_site
set /a attempts+=1
if %attempts% geq 60 goto server_timeout
timeout /t 1 /nobreak >nul
goto wait_for_server

:open_site
start "" http://localhost:3000
echo YouTiers is open in your browser. Keep the server window open while using the site.
exit /b 0

:server_timeout
echo The server did not respond on port 3000 within 60 seconds.
echo Check the YouTiers development server window for errors.
pause
exit /b 1