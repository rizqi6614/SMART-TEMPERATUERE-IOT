from sqlalchemy import Column, Integer, Float, String, Boolean, DateTime, Index
from datetime import datetime
from app.models.base import Base

class Alarm(Base):
    __tablename__ = "alarms"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(String(50), index=True, default="ESP32_TP3SR_01")
    level = Column(String(20), index=True, nullable=False)  # WARNING, CRITICAL, SENSOR_ERROR, OFFLINE
    message = Column(String(255), nullable=False)
    temperature = Column(Float, nullable=True)
    is_acknowledged = Column(Boolean, default=False, nullable=False)
    acknowledged_at = Column(DateTime, nullable=True)
    acknowledged_by = Column(String(100), nullable=True)
    created_at = Column(DateTime, index=True, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        Index("idx_alarm_level_created", "level", "created_at"),
    )

