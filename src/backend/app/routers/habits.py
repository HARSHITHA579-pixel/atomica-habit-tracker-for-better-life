from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.core.db import get_db
from app.core.envelope import ApiError, respond
from app.deps import client_tz, current_user, resolve_today
from app.schemas import CreateHabitIn, ToggleIn, UpdateHabitIn
from app.services.workspace import Workspace, maybe_streak_notification

router = APIRouter(prefix="/v1/habits", tags=["habits"])


def _ws(request, db, user, date_key=None) -> Workspace:
    return Workspace(db, user, client_tz(request, user), resolve_today(request, user, date_key))


def _owned_habit(db: Session, user: m.User, habit_id: str) -> m.Habit:
    h = db.get(m.Habit, habit_id)
    if h is None or h.user_id != user.id or h.archived:
        raise ApiError("NOT_FOUND", "Habit not found.", 404)
    return h


@router.get("")
def list_habits(request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    return respond(request, _ws(request, db, user).habits_payload())


@router.get("/history")
def history(request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    return respond(request, _ws(request, db, user).habit_history_payload(limit=100))


@router.post("")
def create_habit(body: CreateHabitIn, request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    habit = m.Habit(user_id=user.id, title=body.title, cue=body.cue, identity_tag=body.identity_tag or "Consistent Mover",
                    kind=body.kind, category=body.category, time_of_day=body.time_of_day, frequency=body.frequency,
                    target_label=body.target_label or f"{body.target_minutes} min", target_minutes=body.target_minutes)
    db.add(habit)
    db.commit()
    return respond(request, _ws(request, db, user).habit_payload(habit), 201)


@router.patch("/{habit_id}")
def update_habit(habit_id: str, body: UpdateHabitIn, request: Request, user: m.User = Depends(current_user),
                 db: Session = Depends(get_db)):
    habit = _owned_habit(db, user, habit_id)
    for field, value in body.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(habit, field, value)
    db.commit()
    return respond(request, _ws(request, db, user).habit_payload(habit))


@router.delete("/{habit_id}")
def archive_habit(habit_id: str, request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    habit = _owned_habit(db, user, habit_id)
    habit.archived = True
    db.commit()
    return respond(request, {"deletedId": habit.id})


@router.post("/{habit_id}/toggle")
def toggle(habit_id: str, body: ToggleIn, request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    habit = _owned_habit(db, user, habit_id)
    date_key = resolve_today(request, user, body.date_key)
    existing = db.scalar(select(m.HabitLog).where(m.HabitLog.habit_id == habit.id, m.HabitLog.date_key == date_key))
    log: m.HabitLog | None = None
    if body.completed:
        minutes = body.completed_minutes if body.completed_minutes else habit.target_minutes
        status = "Avoided" if habit.kind == "reduce" else "Completed"
        if existing:
            existing.completed_minutes, existing.status = minutes, status
            existing.logged_at = datetime.now(timezone.utc)
            log = existing
        else:
            log = m.HabitLog(user_id=user.id, habit_id=habit.id, date_key=date_key, completed_minutes=minutes,
                             status=status, note=habit.cue)
            db.add(log)
    elif existing:
        db.delete(existing)
    db.flush()
    ws = _ws(request, db, user, body.date_key)
    view = ws.habit_view(habit)
    if body.completed:
        maybe_streak_notification(db, user.id, habit.title, view["streak"])
    db.commit()
    score, status_label = ws.today_energy()
    history_log = None
    if log is not None:
        from app.services import serializers as sz
        history_log = sz.history_dict(log, habit.title, habit.kind, ws.tz)
    return respond(request, {
        "habit": ws.habit_payload(habit),
        "historyLog": history_log,
        "updatedEnergy": {"score": score, "status": status_label},
        "updatedWeeklyPoint": ws.weekly_today(),
    })
