"""
ORM models.

patients     demographics, history, lifestyle, contact, and the readings taken at registration
assessments  one row per risk assessment: a snapshot of the measurements and model inputs used,
             plus the prediction, explanation, guidance and model version. Snapshots keep history
             reproducible even after the patient record is edited or the model is retrained.
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Patient(Base):
    __tablename__ = "patients"
    # Never reuse IDs of deleted rows, so old links can't silently point at a different patient.
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(16), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    age: Mapped[int] = mapped_column(Integer)
    gender: Mapped[str] = mapped_column(String(16))
    phone: Mapped[str | None] = mapped_column(String(24))
    emergency_contact: Mapped[str | None] = mapped_column(String(120))
    height_cm: Mapped[float] = mapped_column(Float)
    conditions: Mapped[list] = mapped_column(JSON, default=list)
    medications: Mapped[list] = mapped_column(JSON, default=list)
    smoking: Mapped[str] = mapped_column(String(16))
    alcohol: Mapped[str] = mapped_column(String(16))
    lives_alone: Mapped[bool] = mapped_column(Boolean, default=False)
    mobility_aid: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(Text)
    # Readings taken at registration (frontend "measurements" shape, camelCase keys).
    measurements: Mapped[dict] = mapped_column(JSON)
    measurements_recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=False)
    registered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    assessments: Mapped[list["Assessment"]] = relationship(
        back_populates="patient", cascade="all, delete-orphan", passive_deletes=True,
        order_by="Assessment.assessed_at",
    )


class Assessment(Base):
    __tablename__ = "assessments"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id", ondelete="CASCADE"), index=True)
    assessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    # Measurements used (camelCase keys, incl. derived bmi and medicationCount).
    vitals: Mapped[dict] = mapped_column(JSON)
    # Exact raw row passed to the model (ml.features.RAW_COLUMNS).
    model_input: Mapped[dict] = mapped_column(JSON)
    category: Mapped[str] = mapped_column(String(16), index=True)
    probabilities: Mapped[dict] = mapped_column(JSON)
    risk_index: Mapped[float] = mapped_column(Float)
    explanation: Mapped[dict | None] = mapped_column(JSON)
    guidance: Mapped[list] = mapped_column(JSON, default=list)
    model_version: Mapped[str] = mapped_column(String(64))
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    patient: Mapped[Patient] = relationship(back_populates="assessments")


class AppSetting(Base):
    """Key/value workspace settings (organisation name for reports, etc.)."""

    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
