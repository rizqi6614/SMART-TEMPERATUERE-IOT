from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.database.session import get_db
from app.models.notification import Notification

router = APIRouter(prefix="/notifications", tags=["Notifications"])

@router.get("")
def get_notifications(
    unread_only: bool = Query(False),
    limit: int = Query(50, le=200),
    db: Session = Depends(get_db)
):
    query = db.query(Notification)
    if unread_only:
        query = query.filter(Notification.is_read == False)

    total_unread = db.query(Notification).filter(Notification.is_read == False).count()
    notifs = query.order_by(desc(Notification.created_at)).limit(limit).all()

    return {
        "total_unread": total_unread,
        "data": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "level": n.level,
                "temperature": n.temperature,
                "alarm_id": n.alarm_id,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat()
            }
            for n in notifs
        ]
    }

@router.post("/{id}/mark-read")
def mark_notification_read(id: int, db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(Notification.id == id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notifikasi tidak ditemukan.")
    notif.is_read = True
    db.commit()
    return {"success": True}

@router.post("/mark-all-read")
def mark_all_notifications_read(db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.is_read == False).update({"is_read": True})
    db.commit()
    return {"success": True}

@router.delete("/clear")
def clear_all_notifications(db: Session = Depends(get_db)):
    db.query(Notification).delete()
    db.commit()
    return {"success": True}

