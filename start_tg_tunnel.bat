@echo off
cd /d "%~dp0"
start "Vite Preview" cmd /k "npm run preview -- --bypass-lock"
timeout /t 2 /nobreak >nul
cloudflared.exe tunnel --protocol http2 --url http://127.0.0.1:4173
pause
