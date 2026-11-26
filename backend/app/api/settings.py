from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.models.settings import SystemConfiguration
from app.models.device import DeviceStatus
from app.schemas.settings import SettingsModel
from app.api.deps import get_current_admin
from app.websocket.connection_manager import ws_manager
import asyncio

router = APIRouter(prefix="/settings", tags=["Settings"])

@router.get("")
def get_settings(db: Session = Depends(get_db)):
    config = db.query(SystemConfiguration).first()
    if not config:
        config = SystemConfiguration()
        db.add(config)
        db.commit()
        db.refresh(config)

    # Return dictionary with masked password
    res = {
        column.name: getattr(config, column.name)
        for column in config.__table__.columns
    }
    if res.get("mqtt_password"):
        res["mqtt_password"] = "••••••••"
    return res

@router.put("")
async def update_settings(
    settings_in: SettingsModel,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    config = db.query(SystemConfiguration).first()
    if not config:
        config = SystemConfiguration()
        db.add(config)

    # Validate thresholds: normal_max < warning_max <= critical
    w_max = settings_in.temp_warning_max if settings_in.temp_warning_max is not None else config.temp_warning_max
    n_max = settings_in.temp_normal_max if settings_in.temp_normal_max is not None else config.temp_normal_max
    c_max = settings_in.temp_critical if settings_in.temp_critical is not None else config.temp_critical

    if w_max <= n_max:
        raise HTTPException(
            status_code=400,
            detail="Batas Warning harus lebih tinggi daripada batas Normal Maksimal."
        )
    if c_max < w_max:
        raise HTTPException(
            status_code=400,
            detail="Batas Kritis harus lebih tinggi atau sama dengan batas Warning."
        )

    # Apply updates
    update_data = settings_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "mqtt_password" and value == "••••••••":
            continue  # do not overwrite existing masked password
        setattr(config, field, value)

    # Update device status demo mode flag
    if settings_in.is_demo_mode is not None:
        dev = db.query(DeviceStatus).filter(
            (DeviceStatus.device_id == "ESP32_TPS3R_01") | (DeviceStatus.device_id == "ESP32_TP3SR_01")
        ).first()
        if dev:
            dev.is_demo_mode = settings_in.is_demo_mode

    db.commit()
    db.refresh(config)

    # Broadcast updated thresholds to WebSocket clients
    await ws_manager.broadcast({
        "type": "SETTINGS_UPDATE",
        "payload": {
            "temp_normal_min": config.temp_normal_min,
            "temp_normal_max": config.temp_normal_max,
            "temp_warning_max": config.temp_warning_max,
            "temp_critical": config.temp_critical,
            "hysteresis": config.hysteresis,
            "is_demo_mode": config.is_demo_mode
        }
    })

    return {"success": True, "message": "Pengaturan sistem berhasil diperbarui."}

