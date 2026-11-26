from sqlalchemy import Column, Integer, Float, String, Boolean, DateTime, Index
from datetime import datetime
from app.models.base import Base

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(100), nullable=False)
    message = Column(String(255), nullable=False)
    level = Column(String(20), index=True, default="INFO")  # INFO, WARNING, CRITICAL, SENSOR_ERROR, OFFLINE
    temperature = Column(Float, nullable=True)
    alarm_id = Column(Integer, nullable=True)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime, index=True, default=datetime.utcnow, nullable=False)

