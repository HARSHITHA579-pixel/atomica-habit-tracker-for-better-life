from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.envelope import respond
from app.deps import current_user, workspace
from app.models import User
from app.schemas import PrivacyIn, ThemeIn, UpdateProfileIn
from app.services import serializers as sz

router = APIRouter(prefix="/v1/profile", tags=["profile"])

FIELD_MAP = {
    "first_name": "first_name", "full_name": "full_name", "gender": "gender", "role_or_focus": "role_or_focus",
    "companion_name": "companion_name", "companion_tone": "companion_tone",
    "daily_reminder_time": "daily_reminder_time", "evening_check_in_time": "evening_checkin_time",
    "quiet_hours_enabled": "quiet_hours", "weekly_digest_enabled": "weekly_digest",
    "habit_nudges_enabled": "habit_nudges",
}


@router.get("")
def get_profile(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return respond(request, workspace(request, db, user).user_payload())


@router.patch("")
def patch_profile(body: UpdateProfileIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    for field, value in body.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(user, FIELD_MAP[field], value)
    db.commit()
    return respond(request, workspace(request, db, user).user_payload())


@router.patch("/privacy")
def patch_privacy(body: PrivacyIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    current = sz.privacy_dict(user.privacy)
    camel = {"local_only_mode": "localOnlyMode", "blur_journal_previews": "blurJournalPreviews",
             "analytics_opt_in": "analyticsOptIn"}
    for field, value in body.model_dump(exclude_unset=True, exclude_none=True).items():
        current[camel[field]] = value
    user.privacy = current  # reassign so the JSON change is detected
    db.commit()
    return respond(request, sz.privacy_dict(user.privacy))


@router.put("/theme")
def put_theme(body: ThemeIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    user.theme = body.theme
    db.commit()
    return respond(request, {"theme": user.theme})
