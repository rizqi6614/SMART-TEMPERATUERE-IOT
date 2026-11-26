from sqlalchemy import Column, Integer, Float, String, DateTime, Index
from datetime import datetime
from app.models.base import Base

class TemperatureReading(Base):
    __tablename__ = "temperature_readings"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(50), index=True, nullable=False, default="ESP32_TP3SR_01")
    temperature = Column(Float, nullable=False, index=True)
    unit = Column(String(10), default="C", nullable=False)
    sensor = Column(String(50), default="Thermocouple Type K", nullable=False)
    module = Column(String(50), default="MAX6675", nullable=False)
    status = Column(String(20), index=True, default="NORMAL", nullable=False)
    sensor_status = Column(String(20), default="OK", nullable=False)
    delta = Column(Float, default=0.0)
    trend = Column(String(10), default="stable")
    note = Column(String(255), nullable=True)
    timestamp = Column(DateTime, index=True, default=datetime.utcnow, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        Index("idx_reading_device_timestamp", "device_id", "timestamp"),
        Index("idx_reading_status_timestamp", "status", "timestamp"),
    )

