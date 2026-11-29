"""
Fixtures for API tests. Each client gets its own temporary SQLite database and the
committed model artefact (ml/artifacts/model.joblib), so tests never touch data/app.db.
"""
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from ml.predictor import RiskPredictor


@pytest.fixture(scope="session")
def predictor():
    return RiskPredictor.load()


def _client(tmp_path, predictor, seed: bool):
    settings = Settings(database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}", seed_demo_data=seed)
    return TestClient(create_app(settings, predictor=predictor))


@pytest.fixture
def client(tmp_path, predictor):
    """Empty database."""
    with _client(tmp_path, predictor, seed=False) as c:
        yield c


@pytest.fixture(scope="session")
def seeded_client(tmp_path_factory, predictor):
    """Database seeded with the 24 synthetic demo patients (shared, treat as read-only)."""
    with _client(tmp_path_factory.mktemp("seeded"), predictor, seed=True) as c:
        yield c


@pytest.fixture
def no_model_client(tmp_path):
    settings = Settings(database_url=f"sqlite:///{(tmp_path / 'nomodel.db').as_posix()}", seed_demo_data=False)
    with TestClient(create_app(settings, load_model=False)) as c:
        yield c


API = "/api/v1"


def patient_payload(**over):
    body = {
        "code": "EHR-0100",
        "name": "Eleanor Whitmore",
        "age": 83,
        "gender": "Female",
        "phone": "07700 900456",
        "emergencyContact": "Sam Whitmore, son",
        "heightCm": 161,
        "conditions": ["Hypertension", "Osteoporosis", "hypertension "],
        "medications": ["Amlodipine", "Alendronate", "Vitamin D"],
        "smoking": "Former",
        "alcohol": "None",
        "livesAlone": True,
        "mobilityAid": False,
        "notes": None,
        "measurements": {
            "weightKg": 58.4, "systolic": 128, "diastolic": 78, "heartRate": 79, "spo2": 93,
            "glucose": 131, "activity": "Light", "sleepHours": 6, "falls12m": 2,
        },
    }
    body.update(over)
    return body


MEASUREMENTS = {
    "weightKg": 58, "systolic": 134, "diastolic": 80, "heartRate": 82, "spo2": 92,
    "glucose": 140, "activity": "Light", "sleepHours": 5.5, "falls12m": 2,
}
