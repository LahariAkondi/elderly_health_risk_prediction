from collections.abc import Iterator

from fastapi import Request
from sqlalchemy.orm import Session

from ml.predictor import RiskPredictor

from ..config import Settings


def get_db(request: Request) -> Iterator[Session]:
    yield from request.app.state.database.session()


def get_predictor(request: Request) -> RiskPredictor | None:
    """None when no trained model is available; prediction services then return 503."""
    return request.app.state.predictor


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings
