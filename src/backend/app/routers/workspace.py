from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.envelope import respond
from app.deps import COOKIE_NAME, client_tz, current_user, resolve_today
from app.defaults import DEFAULT_MEMORY, DEFAULT_PRIVACY
from app.models import User
from app.services.workspace import Workspace, purge_user_data, seed_user

router = APIRouter(tags=["workspace"])


def _ws(request: Request, db: Session, user: User, date_key: str | None = None) -> Workspace:
    return Workspace(db, user, client_tz(request, user), resolve_today(request, user, date_key))


@router.get("/v1/workspace/bootstrap")
def bootstrap(request: Request, dateKey: str | None = Query(default=None), timezone_: str | None = Query(default=None, alias="timezone"),
              user: User = Depends(current_user), db: Session = Depends(get_db)):
    return respond(request, _ws(request, db, user, dateKey).state())


@router.get("/v1/workspace/export")
def export_all(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    ws = _ws(request, db, user)
    state = ws.state(trend_days=30)
    state["journalEntries"] = ws.journal_payload(limit=1000)
    state["habitHistory"] = ws.habit_history_payload(limit=1000)
    state["chatMessages"] = ws.chat_payload(limit=1000)
    return respond(request, {"exportedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                             "schemaVersion": "1.0", "workspace": state})


@router.post("/v1/workspace/reset")
def reset(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    purge_user_data(db, user.id)
    user.memory = {k: (list(v) if isinstance(v, list) else v) for k, v in DEFAULT_MEMORY.items()}
    user.privacy = dict(DEFAULT_PRIVACY)
    db.flush()
    seed_user(db, user, resolve_today(request, user))
    db.commit()
    return respond(request, _ws(request, db, user).state())


@router.delete("/v1/account")
def delete_account(request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    purge_user_data(db, user.id, keep_user=False)
    db.commit()
    resp = respond(request, {"deleted": True})
    resp.delete_cookie(COOKIE_NAME, path="/")
    return resp
