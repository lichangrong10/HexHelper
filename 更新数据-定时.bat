@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"

if not exist "_hd_update" mkdir "_hd_update"
"%NODE%" "%~dp0scripts\update-data.js" >> "%~dp0_hd_update\update.log" 2>&1
