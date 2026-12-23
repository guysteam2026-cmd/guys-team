@echo off
cd /d "%~dp0games\cursebound"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0games\cursebound\serve.ps1" -NoBrowser
