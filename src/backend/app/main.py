import logging
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.core import envelope
from app.core.config import get_settings
from app.core.db import init_db
from app.core.envelope import respond
from app.deps import COOKIE_NAME
from app.routers import ai, auth, energy, habits, insights, journal, notifications, profile, workspace

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
settings = get_settings()
settings.validate_for_runtime()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if not settings.is_production:
        init_db()
    yield


app = FastAPI(
    title="Atomica API",
    version="0.1.0",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)
envelope.install(app)

UNSAFE = {"POST", "PUT", "PATCH", "DELETE"}


def _origin_allowed(origin: str) -> bool:
    if origin != origin.strip():
        return False
    try:
        parsed = urlsplit(origin)
    except ValueError:
        return False
    if (
        parsed.scheme.lower() not in {"http", "https"}
        or not parsed.netloc
        or parsed.path
        or parsed.query
        or parsed.fragment
        or parsed.username
        or parsed.password
    ):
        return False
    normalized = f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"
    return origin == normalized and normalized in settings.origins


@app.middleware("http")
async def security_mw(request: Request, call_next):
    origin = request.headers.get("origin")
    if settings.origins and request.method in UNSAFE:
        if origin:
            if not _origin_allowed(origin):
                return envelope.error_response(request, 403, "FORBIDDEN", "Origin not allowed.")
        elif request.cookies.get(COOKIE_NAME):
            return envelope.error_response(request, 403, "FORBIDDEN", "Origin required.")
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    if request.url.path.startswith("/v1"):
        response.headers["Cache-Control"] = "no-store"
    return response


if settings.origins:
    app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_credentials=True,
                       allow_methods=["*"], allow_headers=["*"])


@app.get("/v1/health")
def health(request: Request):
    return respond(request, {"status": "ok", "llmProvider": settings.llm_provider})


for r in (auth.router, profile.router, workspace.router, habits.router, journal.router, energy.router,
          ai.router, insights.router, notifications.router):
    app.include_router(r)
