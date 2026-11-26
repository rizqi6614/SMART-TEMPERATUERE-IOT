import asyncio
import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import init_db, SessionLocal, get_db
from app.websocket.connection_manager import ws_manager
from app.mqtt.subscriber import mqtt_subscriber
from app.services.demo_simulator import demo_simulator
from app.models.reading import TemperatureReading
from app.models.device import DeviceStatus
from app.models.settings import SystemConfiguration
from app.models.alarm import Alarm
from app.api import (
    auth,
    dashboard,
    temperature,
    alarms,
    notifications,
    device,
    settings as settings_api,
    mqtt_api,
    export,
    users,
)

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup:
    logger.info("Initializing Insinerator TP3SR Database...")
    init_db()

    is_testing = os.getenv("TESTING", "false").lower() == "true"
    is_serverless = bool(os.getenv("VERCEL"))
    simulator_task = None

    if not is_testing and not is_serverless:
        # Pass the event loop to MQTT Subscriber
        loop = asyncio.get_running_loop()
        mqtt_subscriber.set_event_loop(loop)
        mqtt_subscriber.start()

        # Start Demo Simulator HANYA jika IS_DEMO_MODE=true di config
        if settings.IS_DEMO_MODE:
            simulator_task = asyncio.create_task(demo_simulator.run())
            logger.info("Demo Simulator AKTIF (IS_DEMO_MODE=true)")
        else:
            logger.info("Demo Simulator NONAKTIF – menunggu data nyata dari ESP32 (IS_DEMO_MODE=false)")
    elif is_serverless:
        logger.info("Running in Vercel Serverless mode – skipping persistent MQTT/simulator threads.")

    yield

    # Shutdown:
    logger.info("Stopping MQTT Subscriber & Demo Simulator...")
    if not is_testing and not is_serverless:
        mqtt_subscriber.stop()
        demo_simulator.stop()
        if simulator_task:
            simulator_task.cancel()
            try:
                await simulator_task
            except asyncio.CancelledError:
                pass

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API & IoT Telemetry Hub untuk Monitoring Suhu Insinerator TP3SR",
    lifespan=lifespan
)

# Enable CORS for frontend Vite development & production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# WebSocket Endpoint for Real-time Monitoring
@app.websocket("/ws/monitoring")
async def websocket_monitoring(websocket: WebSocket):
    await ws_manager.connect(websocket)
    db: Session = SessionLocal()
    try:
        # Send initial state immediately upon connection
        latest = db.query(TemperatureReading).order_by(TemperatureReading.timestamp.desc()).first()
        dev = db.query(DeviceStatus).filter(
            (DeviceStatus.device_id == "ESP32_TPS3R_01") | (DeviceStatus.device_id == "ESP32_TP3SR_01")
        ).first()
        config = db.query(SystemConfiguration).first()
        recent = db.query(TemperatureReading).order_by(TemperatureReading.timestamp.desc()).limit(20).all()
        total_r = db.query(TemperatureReading).count()
        total_a = db.query(Alarm).count()
        active_a = db.query(Alarm).filter(Alarm.is_acknowledged == False).count()

        init_payload = {
            "type": "INIT",
            "payload": {
                "current_reading": {
                    "temperature": latest.temperature if latest else 0.0,
                    "unit": "°C",
                    "status": latest.status if latest else "NORMAL",
                    "sensor_status": latest.sensor_status if latest else "OK",
                    "delta": latest.delta if latest else 0.0,
                    "trend": latest.trend if latest else "stable",
                    "timestamp": latest.timestamp.isoformat() if latest else None,
                    "sensor": latest.sensor if latest else "Thermocouple Type K",
                    "module": latest.module if latest else "MAX6675",
                },
                "device_status": {
                    "device_id": dev.device_id if dev else "ESP32_TP3SR_01",
                    "status": dev.status if dev else "ONLINE",
                    "ip_address": dev.ip_address if dev else "192.168.1.105",
                    "rssi": dev.rssi if dev else -62,
                    "ssid": dev.ssid if dev else "TP3SR_INDUSTRIAL_WIFI",
                    "uptime_seconds": dev.uptime_seconds if dev else 0,
                    "is_demo_mode": dev.is_demo_mode if dev else False,
                },
                "summary": {
                    "total_readings": total_r,
                    "total_alarms": total_a,
                    "active_alarms": active_a,
                    "system_uptime": f"{(dev.uptime_seconds or 0)//3600}j {((dev.uptime_seconds or 0)%3600)//60}m" if dev else "0j 0m",
                    "combustion_duration": "02:15:00",
                },
                "thresholds": {
                    "temp_normal_min": config.temp_normal_min if config else 0.0,
                    "temp_normal_max": config.temp_normal_max if config else 800.0,
                    "temp_warning_max": config.temp_warning_max if config else 1000.0,
                    "temp_critical": config.temp_critical if config else 1000.0,
                    "hysteresis": config.hysteresis if config else 5.0,
                },
                "recent_readings": [
                    {
                        "id": r.id,
                        "temperature": r.temperature,
                        "unit": r.unit,
                        "status": r.status,
                        "sensor_status": r.sensor_status,
                        "delta": r.delta,
                        "trend": r.trend,
                        "note": r.note,
                        "timestamp": r.timestamp.isoformat()
                    }
                    for r in recent
                ]
            }
        }
        await websocket.send_json(init_payload)

        # Keep listening for pings / client messages
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket client handler error: {e}")
        ws_manager.disconnect(websocket)
    finally:
        db.close()

# Include REST Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(temperature.router, prefix=settings.API_V1_STR)
app.include_router(alarms.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(device.router, prefix=settings.API_V1_STR)
app.include_router(settings_api.router, prefix=settings.API_V1_STR)
app.include_router(mqtt_api.router, prefix=settings.API_V1_STR)
app.include_router(export.router, prefix=settings.API_V1_STR)
app.include_router(users.router, prefix=settings.API_V1_STR)

@app.get("/")
@app.get("/api/health")
def root():
    return {
        "system": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "OPERATIONAL",
        "docs_url": "/docs",
        "ws_url": "/ws/monitoring"
    }

