"""Health check, dashboard, model information, settings, PDF reports and demo-data reset."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from pydantic.alias_generators import to_camel
from sqlalchemy.orm import Session

from ml.predictor import RiskPredictor

from ...config import Settings
from ...core.errors import AppError
from ...schemas import WorkspaceSettings
from ...services import assessments as assessment_service
from ...services import dashboard as dashboard_service
from ...services import reports as report_service
from ...services import seed as seed_service
from ...services import settings as settings_service
from ..deps import get_db, get_predictor, get_settings_dep

router = APIRouter()


def camelize(obj):
    """Recursively camelCase dict keys (ML metadata uses snake_case). Class names like 'low' are unaffected."""
    if isinstance(obj, dict):
        return {to_camel(k) if isinstance(k, str) else k: camelize(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [camelize(v) for v in obj]
    return obj


@router.get("/health", tags=["system"], summary="Liveness and model status")
def health(predictor: RiskPredictor | None = Depends(get_predictor)):
    return {
        "status": "ok",
        "modelLoaded": predictor is not None,
        "modelVersion": predictor.model_version if predictor else None,
    }


@router.get("/dashboard/summary", tags=["dashboard"], summary="Aggregates for the overview dashboard")
def dashboard_summary(db: Session = Depends(get_db), settings: Settings = Depends(get_settings_dep)):
    return dashboard_service.summary(db, settings.reassess_after_days)


@router.get("/model/info", tags=["model"], summary="Model version, metrics, CV results and global importance")
def model_info(predictor: RiskPredictor | None = Depends(get_predictor)):
    if predictor is None:
        raise AppError(503, "MODEL_UNAVAILABLE", "The risk model isn't loaded. Train it with `python -m ml.train`.")
    info = predictor.info()
    cv_results = info.pop("cv_results")
    out = camelize(info)
    # Model names are identifiers, not field names, so keep them as-is.
    out["cvResults"] = {name: camelize(result) for name, result in cv_results.items()}
    return out


@router.post("/admin/reset-demo", tags=["system"], summary="Delete all data and restore the synthetic demo dataset")
def reset_demo(db: Session = Depends(get_db), predictor: RiskPredictor | None = Depends(get_predictor)):
    if predictor is None:
        raise AppError(503, "MODEL_UNAVAILABLE", "Demo data needs the trained model to generate assessments.")
    seed_service.reset(db)
    count = seed_service.seed_demo_data(db, predictor)
    return {"patients": len(seed_service.load_demo_patients()), "assessments": count}


@router.get("/settings", tags=["settings"], summary="Workspace settings used on reports")
def get_workspace_settings(db: Session = Depends(get_db)):
    return settings_service.get_settings(db)


@router.put("/settings", tags=["settings"], summary="Update workspace settings")
def put_workspace_settings(payload: WorkspaceSettings, db: Session = Depends(get_db)):
    return settings_service.update_settings(db, payload)


@router.get(
    "/reports/assessments/{assessment_id}.pdf",
    tags=["reports"],
    summary="Download a PDF report for one assessment",
    response_class=Response,
    responses={200: {"content": {"application/pdf": {}}}},
)
def assessment_report(assessment_id: int, inline: bool = Query(default=False), db: Session = Depends(get_db)):
    a = assessment_service.get_assessment(db, assessment_id)
    previous = assessment_service.previous_assessment(db, a)
    pdf = report_service.build_assessment_pdf(a, previous, settings_service.get_settings(db), datetime.now(timezone.utc))
    disposition = "inline" if inline else "attachment"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disposition}; filename="{report_service.report_filename(a)}"'},
    )
