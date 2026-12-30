@echo off
title Escape from Sema 3D - Helium Studios
cd /d "%~dp0"

set PORT=8123

REM --- find python (py -3 or python) ---
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY where python3 >nul 2>nul && set "PY=python3"

if defined PY goto found
echo.
echo  [!] Python was not found.
echo      Install Python from python.org (tick "Add python.exe to PATH")
echo      and run this file again.
echo.
pause
exit /b 1

:found
echo.
echo  ============================================
echo   ESCAPE FROM SEMA 3D
echo   Server: http://localhost:%PORT%/
echo   Browser will open automatically in a few seconds.
echo   To stop the game: close this window or press Ctrl+C
echo  ============================================
echo.

start "" /min cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:%PORT%/"

%PY% -m http.server %PORT% --bind 127.0.0.1

echo.
echo  Server stopped. Press any key to close...
pause
