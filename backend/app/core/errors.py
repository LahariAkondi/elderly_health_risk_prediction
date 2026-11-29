"""
Error handling. Every error response uses one envelope, which the frontend's
ApiError class understands:

    { "error": { "code": "DUPLICATE_CODE", "message": "...", "details": { "field": "message" } } }

`details` keys are the form field names (camelCase, last path segment), so the
frontend can show messages inline next to the right input.
"""
from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("app")


class AppError(Exception):
    def __init__(self, status: int, code: str, message: str, details: dict | None = None):
        super().__init__(message)
        self.status, self.code, self.message, self.details = status, code, message, details


def not_found(entity: str, id_: object) -> AppError:
    return AppError(404, f"{entity.upper()}_NOT_FOUND", f"No {entity} with ID {id_} exists. It may have been deleted.")


def validation_error(details: dict[str, str], message: str = "Some fields need attention.") -> AppError:
    return AppError(422, "VALIDATION_ERROR", message, details)


def _body(code: str, message: str, details=None) -> dict:
    return {"error": {"code": code, "message": message, "details": details}}


def _friendly(err: dict) -> str:
    kind, msg = err.get("type", ""), err.get("msg", "Invalid value")
    if kind == "missing":
        return "This field is required"
    if kind in {"int_parsing", "float_parsing", "int_type", "float_type"}:
        return "Must be a number"
    if kind == "int_from_float":
        return "Must be a whole number"
    return msg.removeprefix("Value error, ")


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def app_error(_: Request, exc: AppError):
        return JSONResponse(status_code=exc.status, content=_body(exc.code, exc.message, exc.details))

    @app.exception_handler(RequestValidationError)
    async def request_validation(_: Request, exc: RequestValidationError):
        details: dict[str, str] = {}
        for err in exc.errors():
            loc = [str(p) for p in err.get("loc", []) if p not in ("body", "query", "path")]
            field = loc[-1] if loc else "request"
            details.setdefault(field, _friendly(err))
        return JSONResponse(status_code=422, content=_body("VALIDATION_ERROR", "Some fields need attention.", details))

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException):
        code = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}.get(exc.status_code, "HTTP_ERROR")
        return JSONResponse(status_code=exc.status_code, content=_body(code, str(exc.detail)))

    @app.exception_handler(Exception)
    async def unhandled(_: Request, exc: Exception):
        log.exception("Unhandled error", exc_info=exc)
        return JSONResponse(status_code=500, content=_body("INTERNAL_ERROR", "Something went wrong on the server. Try again."))
