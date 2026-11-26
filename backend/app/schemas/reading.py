from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class TemperaturePayload(BaseModel):
    device_id: str = "ESP32_TP3SR_01"
    temperature: float = Field(..., ge=-50.0, le=1350.0)
    unit: str = "C"
    sensor: str = "Thermocouple Type K"
    module: str = "MAX6675"
    status: Optional[str] = "NORMAL"
    sensor_status: Optional[str] = "OK"
    timestamp: Optional[str] = None

class ReadingOut(BaseModel):
    id: int
    device_id: str
    temperature: float
    unit: str
    sensor: str
    module: str
    status: str
    sensor_status: str
    delta: Optional[float] = 0.0
    trend: Optional[str] = "stable"
    note: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True

class StatisticsOut(BaseModel):
    min_temp: float
    max_temp: float
    avg_temp: float
    total_records: int
    alarm_count: int

