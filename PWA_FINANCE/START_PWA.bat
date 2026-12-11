@echo off
setlocal
cd /d "%~dp0"
echo ELIMU Finance PWA - http://127.0.0.1:4175
py -m http.server 4175
