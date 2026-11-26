from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from datetime import datetime, timedelta
from typing import Optional
from app.database.session import get_db
from app.models.reading import TemperatureReading
from app.models.alarm import Alarm

router = APIRouter(prefix="/temperature", tags=["Temperature"])

@router.get("/latest")
def get_latest_temperature(db: Session = Depends(get_db)):
    reading = db.query(TemperatureReading).order_by(desc(TemperatureReading.timestamp)).first()
    if not reading:
        return {
            "temperature": 0.0,
            "unit": "°C",
            "status": "NORMAL",
            "sensor_status": "OK",
            "delta": 0.0,
            "trend": "stable",
            "sensor": "Thermocouple Type K",
            "module": "MAX6675",
            "timestamp": datetime.utcnow().isoformat()
        }

    return {
        "id": reading.id,
        "device_id": reading.device_id,
        "temperature": reading.temperature,
        "unit": "°C",
        "status": reading.status,
        "sensor_status": reading.sensor_status,
        "delta": reading.delta,
        "trend": reading.trend,
        "sensor": reading.sensor,
        "module": reading.module,
        "note": reading.note,
        "timestamp": reading.timestamp.isoformat()
    }

@router.get("/history")
def get_temperature_history(
    range: Optional[str] = Query(None, description="Preset range: 1h, 6h, 12h, 24h, 7d"),
    start_time: Optional[str] = Query(None),
    end_time: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    limit: int = Query(100, le=1000),
    offset: int = Query(0),
    db: Session = Depends(get_db)
):
    query = db.query(TemperatureReading)

    now = datetime.utcnow()
    if range:
        if range == "1h":
            query = query.filter(TemperatureReading.timestamp >= now - timedelta(hours=1))
        elif range == "6h":
            query = query.filter(TemperatureReading.timestamp >= now - timedelta(hours=6))
        elif range == "12h":
            query = query.filter(TemperatureReading.timestamp >= now - timedelta(hours=12))
        elif range == "24h":
            query = query.filter(TemperatureReading.timestamp >= now - timedelta(days=1))
        elif range == "7d":
            query = query.filter(TemperatureReading.timestamp >= now - timedelta(days=7))

    if start_time:
        try:
            st = datetime.fromisoformat(start_time.replace("Z", "+00:00"))
            query = query.filter(TemperatureReading.timestamp >= st)
        except Exception:
            pass

    if end_time:
        try:
            et = datetime.fromisoformat(end_time.replace("Z", "+00:00"))
            query = query.filter(TemperatureReading.timestamp <= et)
        except Exception:
            pass

    if status and status != "ALL":
        query = query.filter(TemperatureReading.status == status)

    total = query.count()
    readings = query.order_by(desc(TemperatureReading.timestamp)).offset(offset).limit(limit).all()

    return {
        "total": total,
        "data": [
            {
                "id": r.id,
                "device_id": r.device_id,
                "temperature": r.temperature,
                "unit": r.unit,
                "status": r.status,
                "sensor_status": r.sensor_status,
                "delta": r.delta,
                "trend": r.trend,
                "note": r.note,
                "timestamp": r.timestamp.isoformat()
            }
            for r in readings
        ]
    }

@router.get("/statistics")
def get_temperature_statistics(
    start_time: Optional[str] = Query(None),
    end_time: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(
        func.min(TemperatureReading.temperature),
        func.max(TemperatureReading.temperature),
        func.avg(TemperatureReading.temperature),
        func.count(TemperatureReading.id)
    )

    if start_time:
        try:
            query = query.filter(TemperatureReading.timestamp >= datetime.fromisoformat(start_time))
        except Exception:
            pass

    if end_time:
        try:
            query = query.filter(TemperatureReading.timestamp <= datetime.fromisoformat(end_time))
        except Exception:
            pass

    if status and status != "ALL":
        query = query.filter(TemperatureReading.status == status)

    res = query.first()
    alarm_count = db.query(Alarm).count()

    return {
        "min_temp": round(res[0], 1) if res and res[0] is not None else 0.0,
        "max_temp": round(res[1], 1) if res and res[1] is not None else 0.0,
        "avg_temp": round(res[2], 1) if res and res[2] is not None else 0.0,
        "total_records": res[3] if res and res[3] is not None else 0,
        "alarm_count": alarm_count
    }

