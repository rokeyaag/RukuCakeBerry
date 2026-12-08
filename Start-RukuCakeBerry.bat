@echo off
title RukuCakeBerry Server (http://localhost:3000)
cd /d "%~dp0web"
if not exist ".next" (
  echo Building RukuCakeBerry web app...
  call npm run build
)
start "" http://localhost:3000
echo Starting RukuCakeBerry on http://localhost:3000 ...
call npm run start
pause
