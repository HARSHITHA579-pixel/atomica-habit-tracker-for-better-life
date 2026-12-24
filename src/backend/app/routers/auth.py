
from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import get_db
from app.core.envelope import ApiError, respond
from app.core.ratelimit import RateLimiter
from app.core.security import (create_session_token, decode_session_token, hash_password, is_valid_email,
                               normalize_email, verify_password)
from app.deps import COOKIE_NAME, client_ip
from app.models import User
from app.schemas import SignInIn, SignUpIn
from app.services import timeutil as tu
from app.services.workspace import Workspace, seed_user

router = APIRouter(prefix="/v1/auth", tags=["auth"])
_settings = get_settings()
_limiter = RateLimiter(_settings.rate_limit_auth_per_min, 60.0)
_DUMMY_HASH = hash_password("not-a-real-password")  # equalizes timing for unknown emails


def _check_rate(request: Request) -> None:
    if not _limiter.allow(client_ip(request)):
        raise ApiError("RATE_LIMITED", "Too many attempts. Please wait a minute and try again.", 429, retryable=True)


def _session_response(request: Request, db: Session, user: User, status_code: int = 200):
    token, exp = create_session_token(user.id, _settings.secret_key, _settings.session_days)
    tz = request.headers.get("x-user-timezone") or user.timezone
    ws = Workspace(db, user, tz, tu.today_key(tz))
    payload = {
        "session": {"userId": user.id, "email": user.email, "authenticated": True,
                    "expiresAt": exp.isoformat().replace("+00:00", "Z")},
        "user": ws.user_payload(),
    }
    resp = respond(request, payload, status_code)
    resp.set_cookie(COOKIE_NAME, token, max_age=_settings.session_days * 86400, httponly=True,
                    secure=_settings.cookie_secure, samesite=_settings.cookie_samesite, path="/")
    return resp


@router.post("/signup")
def signup(body: SignUpIn, request: Request, db: Session = Depends(get_db)):
    _check_rate(request)
    email = normalize_email(body.email)
    if not is_valid_email(email):
        raise ApiError("VALIDATION_ERROR", "Please enter a valid email.", 422, {"email": "Invalid email address."})
    if db.scalar(select(User.id).where(User.email == email)):
        raise ApiError("CONFLICT", "An account with this email already exists.", 409)
    tz = body.timezone if tu.valid_tz(body.timezone) else "UTC"
    user = User(email=email, password_hash=hash_password(body.password), first_name=body.first_name,
                full_name=body.full_name, timezone=tz)
    db.add(user)
    db.flush()
    seed_user(db, user, tu.today_key(tz))
    db.commit()
    return _session_response(request, db, user, 201)


@router.post("/signin")
def signin(body: SignInIn, request: Request, db: Session = Depends(get_db)):
    _check_rate(request)
    user = db.scalar(select(User).where(User.email == normalize_email(body.email)))
    ok = verify_password(body.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not ok:
        raise ApiError("UNAUTHORIZED", "Invalid email or password.", 401)
    return _session_response(request, db, user)


@router.post("/signout")
def signout(request: Request):
    resp = respond(request, {"signedOut": True})
    resp.delete_cookie(COOKIE_NAME, path="/")
    return resp


@router.get("/session")
def session(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get(COOKIE_NAME)
    uid = decode_session_token(token, _settings.secret_key) if token else None
    user = db.get(User, uid) if uid else None
    if not user:
        return respond(request, None)
    return respond(request, {"userId": user.id, "email": user.email, "authenticated": True})
