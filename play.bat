@echo off
chcp 65001 >nul
title Побег от Сёмы 3D — Helium Studios
cd /d "%~dp0"

set PORT=8123

REM --- ищем python (Windows 10/11: py -3 или python) ---
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY where python3 >nul 2>nul && set "PY=python3"

if defined PY goto found
echo.
echo  [!] Python не найден. Поставь Python с python.org (галочка "Add python.exe to PATH")
echo      или просто открой папку через любой локальный сервер и зайди на index.html
echo.
pause
exit /b 1

:found
echo.
echo  ============================================
echo   ПОБЕГ ОТ СЁМЫ 3D
echo   Сервер: http://localhost:%PORT%/
echo   Закрыть игру = закрыть это окно (Ctrl+C)
echo  ============================================
echo.

REM --- открываем браузер через 2 секунды, когда сервер поднимется ---
start "" /min cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:%PORT%/"

%PY% -m http.server %PORT% --bind 127.0.0.1

echo.
echo  Сервер остановлен. Сёма ждёт реванша...
pause
