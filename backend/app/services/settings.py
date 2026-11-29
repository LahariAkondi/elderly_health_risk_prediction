"""Workspace settings stored as key/value rows, with defaults."""
from __future__ import annotations

from sqlalchemy.orm import Session

from ..models import AppSetting
from ..schemas import WorkspaceSettings

DEFAULTS = {"organizationName": "Elder Health Risk research workspace", "preparedBy": "Demo reviewer"}


def get_settings(db: Session) -> dict:
    stored = {s.key: s.value for s in db.query(AppSetting).all()}
    return {k: stored.get(k, v) for k, v in DEFAULTS.items()}


def update_settings(db: Session, payload: WorkspaceSettings) -> dict:
    values = {"organizationName": payload.organization_name.strip(), "preparedBy": payload.prepared_by.strip()}
    for key, value in values.items():
        row = db.get(AppSetting, key)
        if row is None:
            db.add(AppSetting(key=key, value=value))
        else:
            row.value = value
    db.commit()
    return get_settings(db)
