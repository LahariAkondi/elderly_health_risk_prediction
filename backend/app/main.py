"""
FastAPI application.

    uvicorn app.main:app --reload            (from backend/)

Docs at /docs. All endpoints are under /api/v1.
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi import Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from ml.predictor import ModelNotAvailableError, RiskPredictor

from .api.routes import assessments, auth, patients, system
from .config import Settings, get_settings
from .core.auth import COOKIE_NAME, SessionSigner
from .core.errors import AppError, register_error_handlers
from .database import Database
from .services import seed as seed_service

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("app")


def create_app(settings: Settings | None = None, predictor: RiskPredictor | None = None,
               load_model: bool = True) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        db = Database(settings.database_url)
        db.create_all()
        app.state.database = db

        model = predictor
        if model is None and load_model:
            try:
                model = RiskPredictor.load(settings.model_path)
                log.info("Loaded model %s", model.model_version)
            except ModelNotAvailableError as exc:
                log.warning("%s Prediction endpoints will return 503.", exc)
        app.state.predictor = model

        if settings.seed_demo_data and model is not None:
            with db.SessionLocal() as session:
                if seed_service.is_empty(session):
                    log.info("Empty database: seeding synthetic demo data (runs the model for each assessment)...")
                    seed_service.seed_demo_data(session, model)
        yield
        db.engine.dispose()

    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description=(
            "Academic prototype. All demo data is synthetic. Predictions are model outputs, "
            "not diagnoses or clinically validated probabilities."
        ),
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.signer = SessionSigner(settings.session_secret, settings.session_hours * 3600)
    public_api = {f"{settings.api_prefix}/{p}" for p in ("health", "auth/login", "auth/logout", "auth/me")}

    @app.middleware("http")
    async def require_login(request: Request, call_next):
        # Protect every API endpoint except health (Render's check) and the auth endpoints.
        # The web app's static files stay public so the login page can load.
        path = request.url.path
        if settings.auth_enabled and path.startswith(settings.api_prefix) and path not in public_api:
            if app.state.signer.verify(request.cookies.get(COOKIE_NAME)) is None:
                return JSONResponse(status_code=401, content={"error": {
                    "code": "UNAUTHENTICATED", "message": "Sign in to continue.", "details": None}})
        return await call_next(request)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    for router in (system.router, auth.router, patients.router, assessments.router):
        app.include_router(router, prefix=settings.api_prefix)

    dist = settings.frontend_dist.resolve()
    if (dist / "index.html").is_file():
        # Production: serve the built React app from the same origin as the API.
        if (dist / "assets").is_dir():
            app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def spa(full_path: str):
            if full_path.startswith(settings.api_prefix.strip("/") + "/") or full_path == settings.api_prefix.strip("/"):
                raise AppError(404, "NOT_FOUND", "Not Found")
            candidate = (dist / full_path).resolve()
            if full_path and candidate.is_file() and candidate.is_relative_to(dist):
                return FileResponse(candidate)  # favicon.svg and other root files
            return FileResponse(dist / "index.html")  # client-side routes like /patients/3
    else:
        @app.get("/", include_in_schema=False)
        def root():
            return {"name": settings.app_name, "docs": "/docs", "api": settings.api_prefix}

    return app


app = create_app()
