"""
Load the 24 SYNTHETIC demo patients and generate their assessment history with the trained model.

    python scripts/seed_demo_data.py           # only if the database is empty
    python scripts/seed_demo_data.py --reset   # delete all patients/assessments first

The API also seeds automatically on startup when the database is empty (SEED_DEMO_DATA=true).
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import get_settings  # noqa: E402
from app.database import Database  # noqa: E402
from app.services import seed  # noqa: E402
from ml.predictor import RiskPredictor  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reset", action="store_true", help="delete existing patients and assessments first")
    args = parser.parse_args()

    settings = get_settings()
    db = Database(settings.database_url)
    db.create_all()
    predictor = RiskPredictor.load(settings.model_path)
    with db.SessionLocal() as session:
        if args.reset:
            seed.reset(session)
        elif not seed.is_empty(session):
            print("Database already has patients. Use --reset to replace them with the demo data.")
            return
        n = seed.seed_demo_data(session, predictor)
    print(f"Seeded 24 synthetic patients and {n} assessments (model {predictor.model_version}).")


if __name__ == "__main__":
    main()
