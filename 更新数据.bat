@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"

echo ==========================================
echo HexHelper - 数据自动更新
echo ==========================================
echo.

"%NODE%" "%~dp0scripts\update-data.js"

if errorlevel 1 (
  echo.
  echo [失败] 更新没有完成，请看看上面的报错信息。
) else (
  echo.
  echo [完成] data 数据已更新，刷新「HexHelper.html」就能看到新数据。
)

echo.
pause
