"""
Dashboard aggregates. Same response shape as the frontend mock
(frontend/src/mocks/selectors.js `buildDashboardSummary`).
"""
from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from .patients import list_patients
from .serializers import as_utc, days_since, now_utc, patient_row

RISK_ORDER = ["low", "moderate", "high"]
RANK = {k: i for i, k in enumerate(RISK_ORDER)}
AGE_BANDS = [(60, 64), (65, 69), (70, 74), (75, 79), (80, 84), (85, 89), (90, 200)]


def flagged_readings(v: dict) -> list[str]:
    """Readings worth a second look. Display flags only, not model explanations."""
    flags = []
    g = lambda k: v.get(k)  # noqa: E731
    if g("spo2") is not None and g("spo2") < 94:
        flags.append(f"SpO₂ {g('spo2')}%")
    if g("systolic") is not None and (g("systolic") >= 150 or g("systolic") < 100):
        flags.append(f"BP {g('systolic')}/{g('diastolic')}")
    if (g("falls12m") or 0) >= 2:
        flags.append(f"{g('falls12m')} falls this year")
    if g("glucose") is not None and g("glucose") >= 180:
        flags.append(f"Glucose {g('glucose')} mg/dL")
    if (g("medicationCount") or 0) >= 5:
        flags.append(f"{g('medicationCount')} medications")
    if g("heartRate") is not None and g("heartRate") >= 95:
        flags.append(f"HR {g('heartRate')} bpm")
    return flags


def _start_of_week(d: datetime) -> datetime:
    day = d.replace(hour=0, minute=0, second=0, microsecond=0)
    return day - timedelta(days=day.weekday())  # Monday


def summary(db: Session, reassess_after_days: int = 45, now: datetime | None = None) -> dict:
    now = now or now_utc()
    patients = list_patients(db)
    rows = [patient_row(p, now) for p in patients]
    assessed = [r for r in rows if r["latest"]]
    all_assessments = [a for p in patients for a in p.assessments]

    risk_counts = {k: sum(1 for r in assessed if r["latest"]["category"] == k) for k in RISK_ORDER}
    escalated = sum(1 for r in assessed if r["previousCategory"] and RANK[r["latest"]["category"]] > RANK[r["previousCategory"]])
    improved = sum(1 for r in assessed if r["previousCategory"] and RANK[r["latest"]["category"]] < RANK[r["previousCategory"]])

    def in_window(a, lo, hi):
        d = days_since(a.assessed_at, now)
        return lo <= d < hi

    due = sorted(
        [r for r in assessed if r["daysSinceAssessment"] > reassess_after_days],
        key=lambda r: -r["daysSinceAssessment"],
    )

    age_bands = []
    for lo, hi in AGE_BANDS:
        band_rows = [r for r in rows if lo <= r["age"] <= hi]
        band = {"band": f"{lo}+" if hi >= 200 else f"{lo}–{hi}", "total": len(band_rows)}
        for k in RISK_ORDER:
            band[k] = sum(1 for r in band_rows if r["latest"] and r["latest"]["category"] == k)
        age_bands.append(band)

    this_week = _start_of_week(now)
    weekly = []
    for i in range(12):
        start = this_week - timedelta(weeks=11 - i)
        end = start + timedelta(weeks=1)
        in_week = [a for a in all_assessments if start <= as_utc(a.assessed_at) < end]
        week = {"weekStart": start, "total": len(in_week), "current": i == 11}
        for k in RISK_ORDER:
            week[k] = sum(1 for a in in_week if a.category == k)
        weekly.append(week)

    by_patient = {p.id: p for p in patients}
    recent = []
    for a in sorted(all_assessments, key=lambda a: as_utc(a.assessed_at), reverse=True)[:7]:
        history = sorted(by_patient[a.patient_id].assessments, key=lambda x: as_utc(x.assessed_at))
        idx = history.index(a)
        p = by_patient[a.patient_id]
        recent.append({
            "id": a.id, "patientId": a.patient_id, "assessedAt": as_utc(a.assessed_at), "vitals": a.vitals,
            "category": a.category, "riskIndex": a.risk_index, "probabilities": a.probabilities,
            "modelVersion": a.model_version,
            "patient": {"id": p.id, "name": p.name, "code": p.code, "age": p.age},
            "previousCategory": history[idx - 1].category if idx > 0 else None,
        })

    attention = sorted(
        [{**r, "flags": flagged_readings(r["latest"]["vitals"])} for r in assessed if r["latest"]["category"] == "high"],
        key=lambda r: -r["latest"]["riskIndex"],
    )

    def share(pred) -> int:
        return round(100 * sum(1 for r in assessed if pred(r["latest"]["vitals"])) / len(assessed)) if assessed else 0

    profile = [
        {"key": "falls", "label": "Fell in the past year", "value": share(lambda v: (v.get("falls12m") or 0) >= 1)},
        {"key": "meds", "label": "Take 5+ medications", "value": share(lambda v: (v.get("medicationCount") or 0) >= 5)},
        {"key": "bp", "label": "Systolic BP 140+", "value": share(lambda v: (v.get("systolic") or 0) >= 140)},
        {"key": "sedentary", "label": "Sedentary", "value": share(lambda v: v.get("activity") == "Sedentary")},
    ]

    return {
        "totals": {
            "patients": len(rows),
            "assessedPatients": len(assessed),
            "newPatients30": sum(1 for r in rows if days_since(r["registeredAt"], now) < 30),
            "assessments30": sum(1 for a in all_assessments if in_window(a, 0, 30)),
            "assessmentsPrev30": sum(1 for a in all_assessments if in_window(a, 30, 60)),
            "highRisk": risk_counts["high"],
            "dueForReassessment": len(due),
        },
        "riskCounts": risk_counts,
        "movement": {"escalated": escalated, "improved": improved},
        "ageBands": age_bands,
        "weeklyActivity": weekly,
        "recentAssessments": recent,
        "attention": attention,
        "dueForReassessment": due,
        "meanAge": round(sum(r["age"] for r in rows) / len(rows)) if rows else 0,
        "profile": profile,
    }
