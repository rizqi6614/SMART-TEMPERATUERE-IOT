from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserOut
from app.api.deps import get_current_admin
from app.core.security import get_password_hash

router = APIRouter(prefix="/users", tags=["Users"])

@router.get("")
def list_users(
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    users = db.query(User).all()
    return {
        "data": [
            {
                "id": u.id,
                "username": u.username,
                "full_name": u.full_name,
                "role": u.role,
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat()
            }
            for u in users
        ]
    }

@router.post("", status_code=status.HTTP_201_CREATED)
def create_user(
    user_in: UserCreate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    existing = db.query(User).filter(User.username == user_in.username).first()
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Username '{user_in.username}' sudah digunakan."
        )

    new_user = User(
        username=user_in.username,
        full_name=user_in.full_name,
        role=user_in.role.upper(),
        hashed_password=get_password_hash(user_in.password),
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {
        "id": new_user.id,
        "username": new_user.username,
        "full_name": new_user.full_name,
        "role": new_user.role,
        "is_active": new_user.is_active,
        "created_at": new_user.created_at.isoformat()
    }

@router.delete("/{id}")
def delete_user(
    id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan.")

    if user.username == "admin":
        raise HTTPException(status_code=400, detail="Akun master admin tidak dapat dihapus.")

    db.delete(user)
    db.commit()
    return {"success": True, "message": f"Pengguna '{user.username}' berhasil dihapus."}

