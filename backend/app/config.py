"""Application settings, read from environment variables or backend/.env."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Elderly Health Risk Prediction API"
    api_prefix: str = "/api/v1"
    database_url: str = f"sqlite:///{(BACKEND_DIR / 'data' / 'app.db').as_posix()}"
    model_path: Path = BACKEND_DIR / "ml" / "artifacts" / "model.joblib"
    # Comma-separated list of allowed browser origins.
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    # Seed the 24 synthetic demo patients on startup when the database is empty.
    seed_demo_data: bool = True
    # Built frontend (Vite `dist`). When it exists, the API also serves the web app from "/".
    frontend_dist: Path = BACKEND_DIR / "static"
    # Login. Auth is ON when both username and password are set (e.g. in Render's Environment tab),
    # OFF otherwise (convenient for local development and tests).
    app_username: str = ""
    app_password: str = ""
    # Secret that signs session cookies. If empty, a random one is generated per process
    # (everyone is signed out on restart). Set it in production.
    session_secret: str = ""
    session_hours: int = 12
    # Days after which a patient is flagged as due for reassessment (mirrors the frontend).
    reassess_after_days: int = 45

    @property
    def auth_enabled(self) -> bool:
        return bool(self.app_username and self.app_password)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
