from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app import models as m
from app.core.db import get_db
from app.core.envelope import respond
from app.deps import current_user, workspace

router = APIRouter(tags=["insights"])


@router.get("/v1/insights")
def insights(request: Request, user: m.User = Depends(current_user), db: Session = Depends(get_db)):
    return respond(request, workspace(request, db, user).insights_bundle())
