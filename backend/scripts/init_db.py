"""
Create the database tables.

    python scripts/init_db.py            # create tables if missing
    python scripts/init_db.py --reset    # drop and recreate (deletes all data)
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import get_settings  # noqa: E402
from app.database import Database  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reset", action="store_true", help="drop all tables first (deletes all data)")
    args = parser.parse_args()
    settings = get_settings()
    db = Database(settings.database_url)
    if args.reset:
        db.drop_all()
        print("Dropped all tables.")
    db.create_all()
    print(f"Tables ready at {settings.database_url}")


if __name__ == "__main__":
    main()
