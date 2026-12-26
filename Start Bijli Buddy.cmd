@echo off
cd /d "%~dp0"
if not exist "server.js" (
 echo Extract the complete ZIP first.
 pause
 exit /b 1
)
node -e "require('node:sqlite')" >nul 2>&1
if errorlevel 1 (
 echo For database mode install Node.js 24. Opening the standalone version instead.
 start "" "%~dp0index.html"
 pause
 exit /b
)
node server.js --open
if errorlevel 1 pause
