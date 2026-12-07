@echo off
setlocal
cd /d "%~dp0"
set "PATH=C:\Users\Iulian\AppData\Local\Programs\node;C:\Users\Iulian\.cargo\bin;C:\Users\Iulian\AppData\Local\Programs\Git\cmd;%PATH%"
echo [StudyX] Pornim varianta Tauri v2 (Rust + WebView2 + Windows Mica)...
npm.cmd run tauri:dev
pause
