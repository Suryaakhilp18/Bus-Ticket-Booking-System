@echo off
setlocal
cd /d "%~dp0"
set "DRIVER=hsqldb.jar"
if not exist "%DRIVER%" set "DRIVER=C:\app\surya\product\26ai\dbhomeFree\sqlcl\lib\ext\hsqldb.jar"
if not exist "%DRIVER%" (
 echo Place hsqldb.jar in this folder.
 exit /b 1
)
if exist "C:\Program Files\Java\jdk-25.0.5.1\bin\javac.exe" set "PATH=C:\Program Files\Java\jdk-25.0.5.1\bin;%PATH%"
javac -d out bus\*.java || exit /b 1
if "%1"=="check-web" (
 node check-web.js "%DRIVER%"
 exit /b
)
if "%1"=="web" (
 node server.js "%DRIVER%"
 exit /b
)
java -cp "out;%DRIVER%" bus.Main %*


