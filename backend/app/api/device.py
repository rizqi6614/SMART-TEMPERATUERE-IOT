from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.models.device import DeviceStatus

router = APIRouter(prefix="/device", tags=["Device"])

@router.get("/status")
def get_device_status(db: Session = Depends(get_db)):
    dev = db.query(DeviceStatus).filter(
        (DeviceStatus.device_id == "ESP32_TPS3R_01") | (DeviceStatus.device_id == "ESP32_TP3SR_01")
    ).first()
    if not dev:
        return {
            "device_id": "ESP32_TPS3R_01",
            "status": "OFFLINE",
            "ip_address": "192.168.1.105",
            "rssi": -65,
            "ssid": "TPS3R_INDUSTRIAL_WIFI",
            "uptime_seconds": 0,
            "is_demo_mode": False,
            "last_heartbeat": None
        }

    return {
        "device_id": dev.device_id,
        "status": dev.status,
        "ip_address": dev.ip_address,
        "rssi": dev.rssi,
        "ssid": dev.ssid,
        "uptime_seconds": dev.uptime_seconds,
        "firmware_version": dev.firmware_version,
        "is_demo_mode": dev.is_demo_mode,
        "last_heartbeat": dev.last_heartbeat.isoformat() if dev.last_heartbeat else None
    }

@router.get("/info")
def get_device_info():
    return {
        "device_id": "ESP32_TPS3R_01",
        "microcontroller": "ESP32 DevKit V1 (Xtensa Dual-Core 240MHz)",
        "sensor": "Thermocouple Type K",
        "module": "MAX6675 Cold-Junction-Compensated K-Thermocouple-to-Digital Converter",
        "interface": "SPI (Serial Peripheral Interface)",
        "pinout": {
            "SCK": "GPIO 18 (VSPI SCK)",
            "CS": "GPIO 5 (VSPI SS)",
            "SO": "GPIO 19 (VSPI MISO)",
            "VCC": "3.3V DC",
            "GND": "GND"
        },
        "measurement_range": "0°C to 1024°C",
        "resolution": "0.25°C",
        "adc_bits": 12,
        "conversion_time": "0.17 seconds (max 0.22s)"
    }

