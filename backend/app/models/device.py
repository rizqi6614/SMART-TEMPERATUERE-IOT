from sqlalchemy import Column, Integer, Float, String, DateTime, Boolean
from datetime import datetime
from app.models.base import Base

class DeviceStatus(Base):
    __tablename__ = "device_status"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(50), unique=True, index=True, default="ESP32_TP3SR_01")
    status = Column(String(20), default="OFFLINE")  # ONLINE, OFFLINE, CONNECTING
    ip_address = Column(String(50), default="192.168.1.105")
    rssi = Column(Integer, default=-65)
    ssid = Column(String(100), default="TP3SR_INDUSTRIAL_WIFI")
    uptime_seconds = Column(Integer, default=0)
    firmware_version = Column(String(20), default="1.0.0")
    last_heartbeat = Column(DateTime, default=datetime.utcnow)
    is_demo_mode = Column(Boolean, default=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

