"""
Seed the 24 SYNTHETIC demo patients (app/seed/demo_patients.json) with a short
assessment history each. Every assessment is produced by the real trained model,
never hard-coded. Dates are relative to "now", so the dashboard always looks current.

Deterministic for a given seed and date.
"""
from __future__ import annotations

import json
import logging
import random
from datetime import datetime, timedelta
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ml.predictor import RiskPredictor

from ..models import Assessment, Patient
from ..schemas import MeasurementsIn, PatientIn
from . import assessments as assessment_service
from . import patients as patient_service
from .serializers import now_utc

log = logging.getLogger("app.seed")
DEMO_FILE = Path(__file__).resolve().parents[1] / "seed" / "demo_patients.json"
ACTIVITY = ["Sedentary", "Light", "Moderate", "Active"]


def load_demo_patients() -> list[dict]:
    return json.loads(DEMO_FILE.read_text(encoding="utf-8"))["patients"]


def _jitter(base: dict, rng: random.Random, drift: float) -> dict:
    """drift > 0: an earlier reading that was healthier than today; drift < 0: one that was worse."""
    j = lambda r: rng.uniform(-r, r)  # noqa: E731
    clamp = lambda v, lo, hi: max(lo, min(hi, v))  # noqa: E731
    idx = ACTIVITY.index(base["activity"])
    shift = (1 if drift > 0 else -1) if abs(drift) >= 1 and rng.random() > 0.35 else 0
    return {
        "weightKg": round(base["weightKg"] + j(1.5) + drift * 0.8, 1),
        "systolic": round(base["systolic"] - drift * 12 + j(6)),
        "diastolic": round(base["diastolic"] - drift * 5 + j(4)),
        "heartRate": round(base["heartRate"] - drift * 4 + j(4)),
        "spo2": round(clamp(base["spo2"] + drift * 2 + j(1), 85, 100)),
        "glucose": round(base["glucose"] - drift * 20 + j(10)),
        "activity": ACTIVITY[clamp(idx + shift, 0, 3)],
        "sleepHours": round(clamp(base["sleepHours"] + j(0.5), 3, 12), 1),
        "falls12m": max(0, base["falls12m"] - (1 if drift > 0 else -1 if drift < 0 else 0)),
    }


def _safe(m: dict) -> dict:
    """Keep jittered readings plausible and inside validation limits (diastolic below systolic)."""
    m = dict(m)
    m["systolic"] = max(88, min(220, m["systolic"]))
    m["diastolic"] = max(50, min(m["diastolic"], m["systolic"] - 15))
    m["heartRate"] = max(45, min(150, m["heartRate"]))
    m["glucose"] = max(65, min(450, m["glucose"]))
    return m


def is_empty(db: Session) -> bool:
    return db.scalar(select(func.count(Patient.id))) == 0


def reset(db: Session) -> None:
    db.query(Assessment).delete()
    db.query(Patient).delete()
    db.commit()


def seed_demo_data(db: Session, predictor: RiskPredictor, now: datetime | None = None, seed: int = 20261120) -> int:
    now = now or now_utc()
    rng = random.Random(seed)
    # Clinic hours (09:00–17:00) in the server's local timezone, stored as UTC.
    today = now.astimezone().replace(hour=9, minute=0, second=0, microsecond=0)
    created_assessments = 0

    for i, p in enumerate(load_demo_patients()):
        n = 1 + int(rng.random() * 4)  # 1-4 assessments
        latest_days_ago = 48 + int(rng.random() * 30) if i % 6 == 5 else int(rng.random() * 34)
        gaps = [14 + int(rng.random() * 24) for _ in range(n - 1)]
        registered_days_ago = latest_days_ago + sum(gaps) + 2 + int(rng.random() * 20)
        registered_at = today - timedelta(days=registered_days_ago)

        # Readings from newest to oldest; the oldest doubles as the registration reading.
        history = []
        days_ago = latest_days_ago
        for k in range(n):
            drift = 0 if k == 0 else k * (1 if rng.random() > 0.4 else -1)
            vitals = dict(p["baseline"]) if k == 0 else _safe(_jitter(p["baseline"], rng, drift))
            slot = today - timedelta(days=days_ago) + timedelta(minutes=30 * int(rng.random() * 16))
            history.append((min(slot, now - timedelta(minutes=45)), vitals))
            if k < len(gaps):
                days_ago += gaps[k]
        history.reverse()

        payload = PatientIn.model_validate({
            **{k: p[k] for k in ("code", "name", "age", "gender", "heightCm", "conditions", "medications",
                                 "smoking", "alcohol", "livesAlone", "mobilityAid")},
            # 07700 900xxx is a UK range reserved for fiction, so these can never be real numbers.
            "phone": f"07700 900{100 + (i + 1) * 7:03d}",
            "measurements": history[0][1],
        })
        patient = patient_service.create_patient(db, payload, is_synthetic=True, registered_at=registered_at)
        for when, vitals in history:
            assessment_service.create(db, predictor, patient.id, MeasurementsIn.model_validate(vitals), assessed_at=when)
            created_assessments += 1

    log.info("Seeded %d synthetic patients and %d model-generated assessments", i + 1, created_assessments)
    return created_assessments
