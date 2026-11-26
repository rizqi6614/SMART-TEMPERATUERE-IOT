from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class AlarmOut(BaseModel):
    id: int
    device_id: str
    level: str
    message: str
    temperature: Optional[float] = None
    is_acknowledged: bool
    acknowledged_at: Optional[datetime] = None
    acknowledged_by: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    level: str
    temperature: Optional[float] = None
    alarm_id: Optional[int] = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True

