"""Standard API envelope + error handling that matches src/types/api-contracts.ts."""
import logging
import uuid
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("atomica")


class ApiError(Exception):
    def __init__(self, code: str, message: str, status: int = 400, details: dict | None = None, retryable: bool = False):
        super().__init__(message)
        self.code, self.message, self.status = code, message, status
        self.details, self.retryable = details, retryable


def _meta(request: Request) -> dict:
    return {
        "requestId": getattr(request.state, "request_id", None),
        "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "timezone": request.headers.get("x-user-timezone"),
    }


def respond(request: Request, data, status_code: int = 200) -> JSONResponse:
    return JSONResponse(
        {"ok": True, "data": data, "error": None, "meta": _meta(request)},
        status_code=status_code,
    )


def error_response(request: Request, status: int, code: str, message: str, details=None, retryable=False) -> JSONResponse:
    meta = _meta(request)
    err = {"code": code, "message": message, "requestId": meta["requestId"], "retryable": retryable}
    if details:
        err["details"] = details
    return JSONResponse({"ok": False, "data": None, "error": err, "meta": meta}, status_code=status)


def install(app: FastAPI) -> None:
    @app.middleware("http")
    async def request_id_mw(request: Request, call_next):
        request.state.request_id = "req_" + uuid.uuid4().hex[:16]
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        return response

    @app.exception_handler(ApiError)
    async def _api_error(request: Request, exc: ApiError):
        return error_response(request, exc.status, exc.code, exc.message, exc.details, exc.retryable)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError):
        details = {}
        for e in exc.errors():
            loc = [str(p) for p in e.get("loc", []) if p not in ("body", "query", "path")]
            details[".".join(loc) or "request"] = str(e.get("msg", "Invalid value"))
        return error_response(request, 422, "VALIDATION_ERROR", "Request validation failed.", details)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException):
        code = {401: "UNAUTHORIZED", 403: "FORBIDDEN", 404: "NOT_FOUND", 409: "CONFLICT", 429: "RATE_LIMITED"}.get(
            exc.status_code, "SERVER_ERROR" if exc.status_code >= 500 else "VALIDATION_ERROR"
        )
        return error_response(request, exc.status_code, code, str(exc.detail))

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        log.exception("Unhandled error on %s %s", request.method, request.url.path)
        return error_response(request, 500, "SERVER_ERROR", "Something went wrong on our side.", retryable=True)
