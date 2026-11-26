@echo off
title Insinerator TP3SR - Backend Server (FastAPI + MQTT)
cd /d "%~dp0backend"
echo ========================================================
echo  Starting Insinerator TP3SR Backend Server...
echo  REST API Docs: http://localhost:8000/docs
echo  WebSocket:     ws://localhost:8000/ws/monitoring
echo ========================================================
"%LOCALAPPDATA%\Programs\Python\Python311\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
pause

