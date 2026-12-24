@echo off
setlocal
cd /d "%~dp0"
set "BUS_OPEN=1"
echo Starting BusGo. Keep this window open while using the website.
call run.cmd web
pause
