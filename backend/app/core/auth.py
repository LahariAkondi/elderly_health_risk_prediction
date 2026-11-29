"""
Single-account login with a signed, HTTP-only session cookie (standard library only).

Cookie value:  base64url("<username>|<expiry_unix>") + "." + HMAC-SHA256(secret, payload)
The server keeps no session state; tampering or expiry makes the cookie invalid.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import time

COOKIE_NAME = "ehr_session"


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


class SessionSigner:
    def __init__(self, secret: str, max_age_seconds: int):
        self._key = (secret or secrets.token_urlsafe(32)).encode()
        self.max_age = max_age_seconds

    def _sig(self, payload: bytes) -> str:
        return _b64(hmac.new(self._key, payload, hashlib.sha256).digest())

    def issue(self, username: str) -> str:
        payload = f"{username}|{int(time.time()) + self.max_age}".encode()
        return _b64(payload) + "." + self._sig(payload)

    def verify(self, token: str | None) -> str | None:
        """Returns the username if the token is authentic and unexpired, else None."""
        if not token or "." not in token:
            return None
        body, sig = token.rsplit(".", 1)
        try:
            payload = base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))
            if not hmac.compare_digest(sig, self._sig(payload)):
                return None
            username, expiry = payload.decode().rsplit("|", 1)
            return username if int(expiry) >= time.time() else None
        except (ValueError, TypeError, UnicodeDecodeError):
            return None


def credentials_match(username: str, password: str, expected_user: str, expected_password: str) -> bool:
    """Constant-time comparison of both fields (digests, so lengths are not leaked)."""
    d = lambda s: hashlib.sha256(s.encode()).digest()  # noqa: E731
    user_ok = hmac.compare_digest(d(username), d(expected_user))
    pass_ok = hmac.compare_digest(d(password), d(expected_password))
    return user_ok and pass_ok
