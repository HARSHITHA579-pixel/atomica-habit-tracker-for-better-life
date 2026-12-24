from fastapi import APIRouter, Depends, Request
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app import models as m
from app.core.db import get_db
from app.core.envelope import ApiError, respond
from app.deps import current_user, workspace

router = APIRouter(prefix="/v1/notifications", tags=["notifications"])


@router.get("")
def list_notifications(request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    return respond(request, workspace(request, db, user).notifications_payload())


@router.post("/read-all")
def read_all(request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    db.execute(update(m.Notification).where(m.Notification.user_id == user.id).values(read=True))
    db.commit()
    return respond(request, {"unreadCount": 0})


@router.patch("/{notification_id}/read")
def read_one(notification_id: str, request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    n = db.get(m.Notification, notification_id)
    if n is None or n.user_id != user.id:
        raise ApiError("NOT_FOUND", "Notification not found.", 404)
    n.read = True
    db.commit()
    unread = db.scalars(select(m.Notification.id).where(m.Notification.user_id == user.id, m.Notification.read.is_(False))).all()
    return respond(request, {"unreadCount": len(unread)})
