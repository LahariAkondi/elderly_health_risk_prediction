import asyncio

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, Field

from ...core.auth import COOKIE_NAME, credentials_match
from ...core.errors import AppError

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=1, max_length=200)


def _status(request: Request) -> dict:
    s = request.app.state.settings
    user = request.app.state.signer.verify(request.cookies.get(COOKIE_NAME)) if s.auth_enabled else None
    return {"authEnabled": s.auth_enabled, "authenticated": (not s.auth_enabled) or user is not None, "username": user}


@router.get("/me", summary="Current session")
def me(request: Request):
    return _status(request)


@router.post("/login", summary="Sign in and receive a session cookie")
async def login(payload: LoginIn, request: Request, response: Response):
    s = request.app.state.settings
    if not s.auth_enabled:
        return _status(request)
    if not credentials_match(payload.username.strip(), payload.password, s.app_username, s.app_password):
        await asyncio.sleep(1)  # slow down password guessing
        raise AppError(401, "INVALID_CREDENTIALS", "Incorrect username or password.")
    response.set_cookie(
        COOKIE_NAME,
        request.app.state.signer.issue(s.app_username),
        max_age=s.session_hours * 3600,
        httponly=True,
        samesite="lax",
        secure=request.url.scheme == "https",
        path="/",
    )
    return {"authEnabled": True, "authenticated": True, "username": s.app_username}


@router.post("/logout", summary="Sign out")
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, path="/")
    return {"authenticated": False}
