@echo off
cd /d "%~dp0"
if not exist node_modules (echo Run setup.cmd first. & pause & exit /b 1)
start "GUYS Game Server" cmd /k npm.cmd run server
start "CURSEBOUND" cmd /k call "%~dp0START-CURSEBOUND.cmd"
echo Open http://localhost:3000/games
call npm.cmd run dev
pause
