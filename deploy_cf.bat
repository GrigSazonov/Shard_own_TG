@echo off
cd /d "%~dp0"
call npm run build || exit /b 1
call npx -y wrangler@latest pages deploy dist --project-name shard-own-tg --branch main --commit-dirty=true
