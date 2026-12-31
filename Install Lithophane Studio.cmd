@echo off
rem Double-click to install Lithophane Studio as a desktop app (Start menu and desktop shortcuts).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\install.ps1" -Launch
if errorlevel 1 pause
