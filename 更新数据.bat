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

"%NODE%" -e "const [maj,min]=process.versions.node.split('.').map(Number); if(maj<22 || (maj===22 && min<13)){console.error('需要 Node 22.13 或更高版本，当前是 '+process.versions.node); process.exit(1)}"
if errorlevel 1 (
  echo.
  echo [失败] 请安装 Node 22.13+ 后再更新。
  echo.
  pause
  exit /b 1
)

"%NODE%" --disable-warning=ExperimentalWarning "%~dp0scripts\update-data.js"

if errorlevel 1 (
  echo.
  echo [失败] 更新没有完成，请看看上面的报错信息。
) else (
  echo.
  echo [完成] 数据已写入 SQLite。若服务已启动，刷新浏览器页面就能看到新数据。
)

echo.
pause
