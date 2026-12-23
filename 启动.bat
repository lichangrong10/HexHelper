@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"

echo ==========================================
echo HexHelper - 启动
echo ==========================================
echo.

"%NODE%" -e "const [maj,min]=process.versions.node.split('.').map(Number); if(maj<22 || (maj===22 && min<13)){console.error('需要 Node 22.13 或更高版本，当前是 '+process.versions.node); process.exit(1)}"
if errorlevel 1 (
  echo.
  echo [失败] 请安装 Node 22.13+ 后再启动。
  echo.
  pause
  exit /b 1
)

start "" "http://127.0.0.1:3780/HexHelper.html"
"%NODE%" --disable-warning=ExperimentalWarning "%~dp0server.js"

echo.
pause
