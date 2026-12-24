@echo off
rem Starts Self Authoring and opens it in Brave (or your default browser).
cd /d "%~dp0"

if not exist node_modules (
  echo Installing, one moment...
  call npm install || goto :fail
)
if not exist dist (
  echo Building the app, one moment...
  call npm run build || goto :fail
)

set "URL=http://127.0.0.1:4173"
set "BRAVE="
for /f "tokens=2,*" %%a in ('reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\brave.exe" /ve 2^>nul ^| find "REG_SZ"') do set "BRAVE=%%b"
if not defined BRAVE for /f "tokens=2,*" %%a in ('reg query "HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\brave.exe" /ve 2^>nul ^| find "REG_SZ"') do set "BRAVE=%%b"

rem Open the browser a moment after the server starts.
if defined BRAVE (
  start "" /b cmd /c "timeout /t 2 >nul & start "" "%BRAVE%" %URL%"
) else (
  start "" /b cmd /c "timeout /t 2 >nul & start "" %URL%"
)

echo Self Authoring is running. Close this window to stop it.
call npm start
exit /b

:fail
echo.
echo Something went wrong. Press any key to close.
pause >nul
