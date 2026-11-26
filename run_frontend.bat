@echo off
title Insinerator TP3SR - Frontend Dashboard (React + Vite)
cd /d "%~dp0frontend"
echo ========================================================
echo  Starting Insinerator TP3SR Web Dashboard...
echo  URL: http://localhost:5173
echo ========================================================
npm run dev -- --host 0.0.0.0 --port 5173
pause

