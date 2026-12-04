@echo off
cd /d "%~dp0.."
start "LyricsBox Server" /min cmd /c "node server.js"
timeout /t 2 /nobreak >nul
start "LyricsBox Agent" /min cmd /c "node agent.js"
