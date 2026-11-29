from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from ml.predictor import RiskPredictor

from ...schemas import AssessmentCreate, AssessmentDetail, AssessmentListItem, AssessmentPreview, PredictionOut
from ...services import assessments as service
from ..deps import get_db, get_predictor

router = APIRouter(prefix="/assessments", tags=["assessments"])


@router.post("", response_model=AssessmentDetail, status_code=status.HTTP_201_CREATED,
             summary="Run and save a risk assessment for a patient")
def create_assessment(payload: AssessmentCreate, db: Session = Depends(get_db),
                      predictor: RiskPredictor | None = Depends(get_predictor)):
    a = service.create(db, predictor, payload.patient_id, payload.measurements, payload.notes, payload.assessed_at)
    return service.detail(db, service.get_assessment(db, a.id))


@router.post("/preview", response_model=PredictionOut, summary="Predict without saving (what-if)")
def preview_assessment(payload: AssessmentPreview, db: Session = Depends(get_db),
                       predictor: RiskPredictor | None = Depends(get_predictor)):
    return service.preview(db, predictor, payload.patient_id, payload.measurements)


@router.get("", response_model=list[AssessmentListItem], summary="All assessments with patient, newest first")
def list_assessments(
    db: Session = Depends(get_db),
    patient_id: int | None = Query(default=None, alias="patientId"),
    category: Literal["low", "moderate", "high"] | None = None,
    limit: int = Query(default=500, ge=1, le=2000),
    offset: int = Query(default=0, ge=0),
):
    items = service.list_assessments(db, patient_id, category, limit, offset)
    prev = service.previous_categories(db)
    return [service.list_item(a, prev.get(a.id)) for a in items]


@router.get("/{assessment_id}", response_model=AssessmentDetail, summary="One assessment with explanation and guidance")
def get_assessment(assessment_id: int, db: Session = Depends(get_db)):
    return service.detail(db, service.get_assessment(db, assessment_id))


@router.delete("/{assessment_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete an assessment")
def delete_assessment(assessment_id: int, db: Session = Depends(get_db)):
    service.delete(db, assessment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
