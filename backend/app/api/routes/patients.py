from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from ...schemas import AssessmentOut, NextCode, PatientDetail, PatientIn, PatientRow
from ...services import patients as service
from ...services.serializers import patient_detail, patient_row
from ..deps import get_db

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("", response_model=list[PatientRow], summary="List all patients with their latest assessment")
def list_patients(db: Session = Depends(get_db)):
    return [patient_row(p) for p in service.list_patients(db)]


@router.get("/next-code", response_model=NextCode, summary="Suggest the next free patient ID")
def next_code(db: Session = Depends(get_db)):
    return {"code": service.next_code(db)}


@router.post("", response_model=PatientDetail, status_code=status.HTTP_201_CREATED, summary="Register a patient")
def create_patient(payload: PatientIn, db: Session = Depends(get_db)):
    return patient_detail(service.create_patient(db, payload))


@router.get("/{patient_id}", response_model=PatientDetail, summary="Patient profile with assessment history")
def get_patient(patient_id: int, db: Session = Depends(get_db)):
    return patient_detail(service.get_patient(db, patient_id))


@router.put("/{patient_id}", response_model=PatientDetail, summary="Update a patient")
def update_patient(patient_id: int, payload: PatientIn, db: Session = Depends(get_db)):
    return patient_detail(service.update_patient(db, patient_id, payload))


@router.delete("/{patient_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a patient and their assessments")
def delete_patient(patient_id: int, db: Session = Depends(get_db)):
    service.delete_patient(db, patient_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{patient_id}/assessments", response_model=list[AssessmentOut], summary="A patient's assessments, newest first")
def patient_assessments(patient_id: int, db: Session = Depends(get_db)):
    return patient_detail(service.get_patient(db, patient_id))["assessments"]
