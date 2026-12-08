@echo off
rem Trivia Studio - starts the live server so players can join from their phones.
rem Keep this window open while you play. Close it (or press Ctrl+C) to stop.
title Trivia Studio live server
cd /d "%~dp0"
set "PY="
py -3 -c "import sys" >nul 2>nul && set "PY=py -3"
if not defined PY python -c "import sys" >nul 2>nul && set "PY=python"
if not defined PY for /d %%D in ("%LocalAppData%\Programs\Python\Python3*") do if exist "%%D\python.exe" set "PY="%%D\python.exe""
if not defined PY goto nopython
%PY% app\live_server.py %*
goto done
:nopython
echo.
echo Python 3 was not found on this computer.
echo Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH", then try again.
:done
echo.
pause
