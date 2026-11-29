@echo off
rem Dublu-click: porneste site-ul local si il deschide ca pe un telefon Android
rem (fereastra Chrome ingusta, cu touch si user-agent de Android).
rem Lasa fereastra asta deschisa cat timp te uiti; inchide-o ca sa opresti serverul.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_site.ps1" -Mobile
pause
