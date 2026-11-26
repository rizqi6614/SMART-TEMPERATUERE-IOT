@echo off
title Insinerator TP3SR Launcher
echo ========================================================
echo  Launching Insinerator TP3SR Smart Monitoring System
echo ========================================================
start "Insinerator TP3SR - Backend" cmd /k "%~dp0run_backend.bat"
timeout /t 3 /nobreak >nul
start "Insinerator TP3SR - Frontend" cmd /k "%~dp0run_frontend.bat"
echo.
echo Kedua layanan (Backend port 8000 dan Frontend port 5173) sedang berjalan.
echo Buka browser di: http://localhost:5173
echo.
pause

