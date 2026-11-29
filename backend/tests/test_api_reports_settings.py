from conftest import API, MEASUREMENTS, patient_payload

from app.services.reports import explanation_sentence


def _assessed(client):
    pid = client.post(f"{API}/patients", json=patient_payload()).json()["id"]
    first = client.post(f"{API}/assessments", json={"patientId": pid, "measurements": {**MEASUREMENTS, "falls12m": 0}}).json()
    second = client.post(f"{API}/assessments", json={"patientId": pid, "measurements": MEASUREMENTS, "notes": "Follow-up"}).json()
    return pid, first, second


def test_settings_defaults_update_and_validation(client):
    s = client.get(f"{API}/settings").json()
    assert s["organizationName"] and "preparedBy" in s
    r = client.put(f"{API}/settings", json={"organizationName": "Riverside Research Unit", "preparedBy": "A. Reviewer"})
    assert r.status_code == 200 and r.json()["organizationName"] == "Riverside Research Unit"
    assert client.get(f"{API}/settings").json()["preparedBy"] == "A. Reviewer"
    bad = client.put(f"{API}/settings", json={"organizationName": "", "preparedBy": ""})
    assert bad.status_code == 422 and "organizationName" in bad.json()["error"]["details"]


def test_pdf_report_download(client):
    _, _, second = _assessed(client)
    r = client.get(f"{API}/reports/assessments/{second['id']}.pdf")
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.headers["content-disposition"].startswith('attachment; filename="EHR-0100_assessment_')
    assert r.content.startswith(b"%PDF") and len(r.content) > 3000
    inline = client.get(f"{API}/reports/assessments/{second['id']}.pdf", params={"inline": True})
    assert inline.headers["content-disposition"].startswith("inline")


def test_pdf_report_unknown_assessment_is_404(client):
    r = client.get(f"{API}/reports/assessments/9999.pdf")
    assert r.status_code == 404 and r.json()["error"]["code"] == "ASSESSMENT_NOT_FOUND"


def test_history_list_includes_patient_and_previous_category(client):
    pid, first, second = _assessed(client)
    items = client.get(f"{API}/assessments").json()
    assert [a["id"] for a in items] == [second["id"], first["id"]]
    assert items[0]["patient"] == {"id": pid, "name": "Eleanor Whitmore", "code": "EHR-0100", "age": 83}
    assert items[0]["previousCategory"] == first["category"] and items[1]["previousCategory"] is None


def test_reset_demo_restores_synthetic_dataset(client):
    _assessed(client)
    r = client.post(f"{API}/admin/reset-demo")
    assert r.status_code == 200 and r.json()["patients"] == 24
    rows = client.get(f"{API}/patients").json()
    assert len(rows) == 24 and all(p["isSynthetic"] for p in rows)


def test_explanation_sentence_matches_frontend_wording():
    c = lambda label, value, pts: {"label": label, "displayValue": value, "contribution": pts}  # noqa: E731
    assert explanation_sentence([c("Age", "86 years", 18), c("Falls in past 12 months", "0", -5.3)]) == (
        "The factors that raised this result most were age (86 years). Falls in past 12 months (0) lowered it."
    )
