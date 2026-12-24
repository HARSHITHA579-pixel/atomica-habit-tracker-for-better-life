from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models as m
from app.core.db import get_db
from app.core.envelope import ApiError, respond
from app.deps import client_tz, current_user, resolve_today
from app.schemas import CreateJournalIn
from app.services import serializers as sz
from app.services.workspace import Workspace, reflection_for

router = APIRouter(prefix="/v1/journal", tags=["journal"])
MOODS = {"Calm", "Focused", "Energized", "Stretched", "Grateful", "Restless"}


@router.get("/entries")
def list_entries(request: Request, dateKey: str | None = None, mood: str | None = None, tag: str | None = None,
                 query: str | None = Query(default=None, max_length=100), cursor: str | None = None,
                 limit: int = Query(default=20, ge=1, le=50),
                 user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    stmt = select(m.JournalEntry).where(m.JournalEntry.user_id == user.id)
    if dateKey:
        stmt = stmt.where(m.JournalEntry.date_key == dateKey)
    if mood and mood != "All":
        if mood not in MOODS:
            raise ApiError("VALIDATION_ERROR", "Unsupported mood.", 422, {"mood": "Unsupported mood."})
        stmt = stmt.where(m.JournalEntry.mood == mood)
    if query:
        like = "%" + query.replace("%", r"\%").replace("_", r"\_") + "%"
        stmt = stmt.where(m.JournalEntry.content.ilike(like, escape="\\"))
    rows = list(db.scalars(stmt.order_by(m.JournalEntry.created_at.desc())))
    if tag:
        rows = [r for r in rows if tag in (r.tags or [])]
    try:
        offset = max(int(cursor), 0) if cursor else 0
    except ValueError:
        raise ApiError("VALIDATION_ERROR", "Invalid cursor.", 422, {"cursor": "Invalid cursor."})
    page = rows[offset:offset + limit]
    tz = client_tz(request, user)
    nxt = str(offset + limit) if offset + limit < len(rows) else None
    return respond(request, {"items": [sz.journal_dict(e, tz) for e in page], "nextCursor": nxt, "totalCount": len(rows)})


@router.post("/entries")
def create_entry(body: CreateJournalIn, request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    date_key = resolve_today(request, user, body.date_key)
    ws = Workspace(db, user, client_tz(request, user), date_key)
    score, _ = ws.today_energy()
    tags = list(dict.fromkeys(t.strip() for t in body.tags if t.strip() and len(t.strip()) <= 32))[:8] or ["Daily Note"]
    entry = m.JournalEntry(user_id=user.id, date_key=date_key, content=body.content, mood=body.mood, tags=tags,
                           energy_at_time=score, voice_captured=body.voice_captured,
                           ai_reflection=reflection_for(body.mood, tags, score))
    db.add(entry)
    db.commit()
    return respond(request, {"entry": sz.journal_dict(entry, ws.tz)}, 201)


@router.delete("/entries/{entry_id}")
def delete_entry(entry_id: str, request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    entry = db.get(m.JournalEntry, entry_id)
    if entry is None or entry.user_id != user.id:
        raise ApiError("NOT_FOUND", "Journal entry not found.", 404)
    db.delete(entry)
    db.commit()
    return respond(request, {"deletedId": entry_id})
