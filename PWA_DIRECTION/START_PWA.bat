@echo off
setlocal
cd /d "%~dp0"
echo ELIMU Mobile PWA - http://127.0.0.1:4174
py -m http.server 4174
