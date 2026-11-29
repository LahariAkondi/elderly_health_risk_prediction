"""The API serves the built frontend (production / Docker) when a dist folder exists."""
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_serves_spa_assets_and_keeps_api_errors(tmp_path, predictor):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><div id=root></div>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    (dist / "favicon.svg").write_text("<svg/>")
    settings = Settings(database_url=f"sqlite:///{(tmp_path / 'db.sqlite').as_posix()}", seed_demo_data=False, frontend_dist=dist)
    with TestClient(create_app(settings, predictor=predictor)) as c:
        assert "id=root" in c.get("/").text
        assert "id=root" in c.get("/patients/3/edit").text          # client-side route
        assert c.get("/assets/app.js").text == "console.log(1)"
        assert c.get("/favicon.svg").headers["content-type"].startswith("image/svg")
        assert c.get("/api/v1/health").json()["status"] == "ok"
        missing = c.get("/api/v1/does-not-exist")
        assert missing.status_code == 404 and missing.json()["error"]["code"] == "NOT_FOUND"
        assert c.get("/docs").status_code == 200


def test_without_dist_root_returns_api_info(client):
    assert client.get("/").json()["api"] == "/api/v1"
