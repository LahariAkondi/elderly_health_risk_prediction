from fastapi.testclient import TestClient

from app.config import Settings
from app.core.auth import SessionSigner
from app.main import create_app
from conftest import API

LOGIN = {"username": "admin", "password": "s3cret-pass"}


def _client(tmp_path, predictor, secret="test-secret"):
    s = Settings(database_url=f"sqlite:///{(tmp_path / 'a.db').as_posix()}", seed_demo_data=False,
                 app_username="admin", app_password="s3cret-pass", session_secret=secret)
    return TestClient(create_app(s, predictor=predictor))


def test_api_is_locked_until_login(tmp_path, predictor):
    with _client(tmp_path, predictor) as c:
        assert c.get(f"{API}/health").status_code == 200  # health stays public for Render
        r = c.get(f"{API}/patients")
        assert r.status_code == 401 and r.json()["error"]["code"] == "UNAUTHENTICATED"
        assert c.get(f"{API}/auth/me").json() == {"authEnabled": True, "authenticated": False, "username": None}

        bad = c.post(f"{API}/auth/login", json={**LOGIN, "password": "wrong"})
        assert bad.status_code == 401 and bad.json()["error"]["code"] == "INVALID_CREDENTIALS"

        ok = c.post(f"{API}/auth/login", json=LOGIN)
        assert ok.status_code == 200 and "httponly" in ok.headers["set-cookie"].lower()
        assert c.get(f"{API}/patients").status_code == 200
        assert c.get(f"{API}/auth/me").json()["username"] == "admin"

        c.post(f"{API}/auth/logout")
        assert c.get(f"{API}/patients").status_code == 401


def test_tampered_or_foreign_cookie_is_rejected(tmp_path, predictor):
    with _client(tmp_path, predictor) as c:
        token = c.post(f"{API}/auth/login", json=LOGIN).cookies["ehr_session"]
        c.cookies.clear()
        c.cookies.set("ehr_session", token[:-2] + "xx")
        assert c.get(f"{API}/patients").status_code == 401
        assert SessionSigner("another-secret", 3600).verify(token) is None
        assert SessionSigner("test-secret", 3600).verify(token) == "admin"


def test_auth_disabled_without_credentials(client):
    assert client.get(f"{API}/auth/me").json()["authenticated"] is True
    assert client.get(f"{API}/patients").status_code == 200
