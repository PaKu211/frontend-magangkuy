@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Pasang Node.js 24 terlebih dahulu. & pause & exit /b 1)
if not exist dist\index.html (
  call npm ci || exit /b 1
  call npm run build || exit /b 1
)
node demo.js
pause
