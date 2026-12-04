@echo off
rem Builds the app and serves it to phones on the same Wi-Fi network.
cd /d "%~dp0"
rem Required so sign-in works when the site is opened by this computer's network address.
set AUTH_TRUST_HOST=true

rem Brings the database and its client up to date after code changes.
call npx prisma migrate deploy
if errorlevel 1 (
  echo Database update failed.
  pause
  exit /b 1
)
call npx prisma generate
if errorlevel 1 (
  echo Database client update failed.
  pause
  exit /b 1
)

call npm run build
if errorlevel 1 (
  echo Build failed.
  pause
  exit /b 1
)

echo.
echo ==== Open one of these on the phone (same Wi-Fi) ====
powershell -NoProfile -Command "Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | ForEach-Object { $_.IPv4Address.IPAddress } | ForEach-Object { 'http://' + $_ + ':3000' }"
echo Keep this window open. Press Ctrl+C to stop.
echo.
call npm start
pause
