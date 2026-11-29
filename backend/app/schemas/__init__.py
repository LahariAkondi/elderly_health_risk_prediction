"""
Pydantic request/response schemas. JSON uses camelCase (matching the frontend);
Python attributes are snake_case.

Request schemas only check *types*. Range, vocabulary and cross-field rules live
in services/validation.py so the messages match the frontend form exactly.
"""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

RiskCategory = Literal["low", "moderate", "high"]


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# ---------------------------------------------------------------- requests
class MeasurementsIn(CamelModel):
    weight_kg: float | None = None
    systolic: float | None = None
    diastolic: float | None = None
    heart_rate: float | None = None
    spo2: float | None = None
    glucose: float | None = None
    activity: str | None = None
    sleep_hours: float | None = None
    falls12m: float | None = Field(default=None, alias="falls12m")


class PatientIn(CamelModel):
    code: str = ""
    name: str = ""
    age: float | None = None
    gender: str | None = None
    phone: str | None = None
    emergency_contact: str | None = None
    height_cm: float | None = None
    conditions: list[str] = Field(default_factory=list)
    medications: list[str] = Field(default_factory=list)
    smoking: str | None = None
    alcohol: str | None = None
    lives_alone: bool = False
    mobility_aid: bool = False
    notes: str | None = None
    measurements: MeasurementsIn = Field(default_factory=MeasurementsIn)


class AssessmentCreate(CamelModel):
    patient_id: int
    measurements: MeasurementsIn
    notes: str | None = None
    assessed_at: datetime | None = None  # defaults to now; seeding uses past dates


class AssessmentPreview(CamelModel):
    patient_id: int
    measurements: MeasurementsIn


# ---------------------------------------------------------------- responses
class Vitals(CamelModel):
    # int | float keeps whole-number readings as ints in JSON (134, not 134.0).
    weight_kg: int | float | None = None
    systolic: int | float | None = None
    diastolic: int | float | None = None
    heart_rate: int | float | None = None
    spo2: int | float | None = None
    glucose: int | float | None = None
    activity: str | None = None
    sleep_hours: int | float | None = None
    falls12m: int | float | None = Field(default=None, alias="falls12m")
    bmi: float | None = None
    medication_count: int | None = None


class CurrentMeasurements(Vitals):
    source: Literal["assessment", "registration"]
    recorded_at: datetime


class Contribution(CamelModel):
    feature: str
    label: str
    value: float | int | str | None
    display_value: str
    contribution: float
    direction: Literal["increases", "decreases", "neutral"]


class Explanation(CamelModel):
    method: str
    units: str
    base_value: float
    output_value: float
    contributions: list[Contribution]


class GuidanceItem(CamelModel):
    id: str
    title: str
    detail: str
    trigger: str


class AssessmentOut(CamelModel):
    id: int
    patient_id: int
    assessed_at: datetime
    vitals: Vitals
    category: RiskCategory
    probabilities: dict[str, float]
    risk_index: float
    model_version: str
    previous_category: RiskCategory | None = None


class PatientBrief(CamelModel):
    id: int
    name: str
    code: str
    age: int


class AssessmentListItem(AssessmentOut):
    patient: PatientBrief


class WorkspaceSettings(CamelModel):
    organization_name: str = Field(min_length=1, max_length=80)
    prepared_by: str = Field(default="", max_length=80)


class PreviousAssessment(CamelModel):
    id: int
    category: RiskCategory
    risk_index: float
    assessed_at: datetime


class AssessmentDetail(AssessmentOut):
    previous: PreviousAssessment | None
    # Exact raw row the model received (snake_case feature names from ml.features), for the input summary.
    model_input: dict
    explanation: Explanation | None
    guidance: list[GuidanceItem]
    notes: str | None = None
    patient: PatientBrief
    disclaimer: str


class PredictionOut(CamelModel):
    category: RiskCategory
    category_label: str
    probabilities: dict[str, float]
    risk_index: float
    model_version: str
    model_name: str
    explanation: Explanation | None
    guidance: list[GuidanceItem]
    disclaimer: str


class PatientRow(CamelModel):
    id: int
    code: str
    name: str
    age: int
    gender: str
    phone: str | None
    emergency_contact: str | None
    height_cm: float
    conditions: list[str]
    medications: list[str]
    smoking: str
    alcohol: str
    lives_alone: bool
    mobility_aid: bool
    notes: str | None
    measurements: dict
    registered_at: datetime
    updated_at: datetime
    is_synthetic: bool
    latest: AssessmentOut | None
    current: CurrentMeasurements | None
    previous_category: RiskCategory | None
    assessment_count: int
    days_since_assessment: int | None


class PatientDetail(PatientRow):
    assessments: list[AssessmentOut]


class NextCode(CamelModel):
    code: str
