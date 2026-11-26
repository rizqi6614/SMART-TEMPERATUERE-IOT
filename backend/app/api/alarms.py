from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import datetime
from typing import Optional
from app.database.session import get_db
from app.models.alarm import Alarm
from app.api.deps import get_current_user
from app.models.user import User

router = APIRouter(prefix="/alarms", tags=["Alarms"])

@router.get("")
def get_alarms(
    level: Optional[str] = Query(None),
    acknowledged: Optional[bool] = Query(None),
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db)
):
    query = db.query(Alarm)
    if level and level != "ALL":
        query = query.filter(Alarm.level == level)
    if acknowledged is not None:
        query = query.filter(Alarm.is_acknowledged == acknowledged)

    total = query.count()
    alarms = query.order_by(desc(Alarm.created_at)).limit(limit).all()

    return {
        "total": total,
        "data": [
            {
                "id": a.id,
                "device_id": a.device_id,
                "level": a.level,
                "message": a.message,
                "temperature": a.temperature,
                "is_acknowledged": a.is_acknowledged,
                "acknowledged_at": a.acknowledged_at.isoformat() if a.acknowledged_at else None,
                "acknowledged_by": a.acknowledged_by,
                "created_at": a.created_at.isoformat()
            }
            for a in alarms
        ]
    }

@router.post("/{id}/acknowledge")
def acknowledge_alarm(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    alarm = db.query(Alarm).filter(Alarm.id == id).first()
    if not alarm:
        raise HTTPException(status_code=404, detail="Alarm tidak ditemukan.")

    alarm.is_acknowledged = True
    alarm.acknowledged_at = datetime.utcnow()
    alarm.acknowledged_by = current_user.full_name
    db.commit()

    return {
        "success": True,
        "message": f"Alarm #{id} berhasil di-acknowledge oleh {current_user.full_name}."
    }

