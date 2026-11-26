from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, date
from app.database.session import get_db
from app.models.reading import TemperatureReading
from app.models.alarm import Alarm
from app.models.device import DeviceStatus
from app.models.settings import SystemConfiguration

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    total_readings = db.query(TemperatureReading).count()
    total_alarms = db.query(Alarm).count()
    active_alarms = db.query(Alarm).filter(Alarm.is_acknowledged == False).count()

    today_start = datetime.combine(date.today(), datetime.min.time())
    today_stats = db.query(
        func.min(TemperatureReading.temperature),
        func.max(TemperatureReading.temperature),
        func.avg(TemperatureReading.temperature)
    ).filter(TemperatureReading.timestamp >= today_start).first()

    min_today = round(today_stats[0], 1) if today_stats and today_stats[0] is not None else 0.0
    max_today = round(today_stats[1], 1) if today_stats and today_stats[1] is not None else 0.0
    avg_today = round(today_stats[2], 1) if today_stats and today_stats[2] is not None else 0.0

    dev = db.query(DeviceStatus).filter(
        (DeviceStatus.device_id == "ESP32_TPS3R_01") | (DeviceStatus.device_id == "ESP32_TP3SR_01")
    ).first()
    dev_status = {
        "status": dev.status if dev else "OFFLINE",
        "device_id": dev.device_id if dev else "ESP32_TPS3R_01",
        "ip_address": dev.ip_address if dev else "192.168.1.105",
        "rssi": dev.rssi if dev else -65,
        "ssid": dev.ssid if dev else "TPS3R_INDUSTRIAL_WIFI",
        "uptime_seconds": dev.uptime_seconds if dev else 0,
        "is_demo_mode": dev.is_demo_mode if dev else False,
        "last_heartbeat": dev.last_heartbeat.isoformat() if dev and dev.last_heartbeat else None
    }

    # Format uptime hours/minutes
    uptime_sec = dev.uptime_seconds if dev else 0
    hours = uptime_sec // 3600
    minutes = (uptime_sec % 3600) // 60
    uptime_str = f"{hours}j {minutes}m"

    # Estimate combustion duration (time where temp was > 200°C)
    burning_readings_count = db.query(TemperatureReading).filter(
        TemperatureReading.temperature >= 200.0,
        TemperatureReading.timestamp >= today_start
    ).count()
    combustion_sec = burning_readings_count * 2
    c_hours = combustion_sec // 3600
    c_minutes = (combustion_sec % 3600) // 60
    combustion_str = f"{c_hours:02d}:{c_minutes:02d}:00"

    return {
        "total_readings": total_readings,
        "total_alarms": total_alarms,
        "active_alarms": active_alarms,
        "min_temp_today": min_today,
        "max_temp_today": max_today,
        "avg_temp_today": avg_today,
        "system_uptime": uptime_str,
        "combustion_duration": combustion_str,
        "device_status": dev_status
    }

