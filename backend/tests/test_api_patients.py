from conftest import API, patient_payload


def create(client, **over):
    r = client.post(f"{API}/patients", json=patient_payload(**over))
    assert r.status_code == 201, r.text
    return r.json()


def test_health_reports_model(client):
    body = client.get(f"{API}/health").json()
    assert body["status"] == "ok" and body["modelLoaded"] is True


def test_create_returns_full_record(client):
    p = create(client)
    assert p["code"] == "EHR-0100"
    assert p["conditions"] == ["Hypertension", "Osteoporosis"]  # trimmed, case-insensitive de-dup
    assert p["latest"] is None and p["assessmentCount"] == 0
    assert p["current"]["source"] == "registration"
    assert p["current"]["bmi"] == 22.5 and p["current"]["medicationCount"] == 3
    assert p["current"]["systolic"] == 128 and isinstance(p["current"]["systolic"], int)
    assert p["isSynthetic"] is False


def test_next_code_and_list(client):
    assert client.get(f"{API}/patients/next-code").json() == {"code": "EHR-0001"}
    create(client)
    assert client.get(f"{API}/patients/next-code").json() == {"code": "EHR-0101"}
    rows = client.get(f"{API}/patients").json()
    assert [r["name"] for r in rows] == ["Eleanor Whitmore"]


def test_duplicate_code_is_409_with_field_detail(client):
    create(client)
    r = client.post(f"{API}/patients", json=patient_payload(code="ehr-0100", name="Someone Else"))
    assert r.status_code == 409
    err = r.json()["error"]
    assert err["code"] == "DUPLICATE_CODE"
    assert "already in use" in err["details"]["code"]


def test_business_validation_messages_match_the_form(client):
    bad = patient_payload(code="x", name="R2-D2", age=59, gender="Robot", smoking="Sometimes")
    bad["measurements"] = {**bad["measurements"], "systolic": 120, "diastolic": 125, "spo2": 101, "falls12m": 1.5}
    r = client.post(f"{API}/patients", json=bad)
    assert r.status_code == 422
    d = r.json()["error"]["details"]
    assert d["code"] == "Use the format EHR-0000"
    assert d["age"] == "This system is for adults aged 60 and over"
    assert d["gender"] == "Select a gender"
    assert d["diastolic"] == "Diastolic must be lower than systolic"
    assert d["spo2"] == "Oxygen saturation must be between 70 and 100 %"
    assert d["falls12m"] == "Falls in past 12 months must be a whole number"
    assert d["smoking"] == "Select smoking status"
    assert "name" in d


def test_type_errors_use_the_error_envelope(client):
    r = client.post(f"{API}/patients", json=patient_payload(heightCm="tall"))
    assert r.status_code == 422
    assert r.json()["error"]["details"] == {"heightCm": "Must be a number"}


def test_update_keeps_reading_date_when_readings_unchanged(client):
    p = create(client)
    body = patient_payload(name="Ellie Whitmore", notes="Edited")
    r = client.put(f"{API}/patients/{p['id']}", json=body)
    assert r.status_code == 200
    updated = r.json()
    assert updated["name"] == "Ellie Whitmore" and updated["notes"] == "Edited"
    assert updated["measurements"]["recordedAt"] == p["measurements"]["recordedAt"]

    body["measurements"] = {**body["measurements"], "weightKg": 60}
    changed = client.put(f"{API}/patients/{p['id']}", json=body).json()
    assert changed["measurements"]["recordedAt"] != p["measurements"]["recordedAt"]


def test_update_can_keep_own_code_but_not_take_another(client):
    a = create(client)
    create(client, code="EHR-0200", name="Other Person")
    assert client.put(f"{API}/patients/{a['id']}", json=patient_payload()).status_code == 200
    assert client.put(f"{API}/patients/{a['id']}", json=patient_payload(code="EHR-0200")).status_code == 409


def test_delete_and_not_found(client):
    p = create(client)
    assert client.delete(f"{API}/patients/{p['id']}").status_code == 204
    r = client.get(f"{API}/patients/{p['id']}")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "PATIENT_NOT_FOUND"
    assert client.delete(f"{API}/patients/{p['id']}").status_code == 404
    assert client.put(f"{API}/patients/999", json=patient_payload()).status_code == 404


def test_unknown_route_uses_error_envelope(client):
    r = client.get(f"{API}/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "NOT_FOUND"


def test_ids_of_deleted_patients_are_not_reused(client):
    first = create(client)
    client.delete(f"{API}/patients/{first['id']}")
    second = create(client, code="EHR-0101")
    assert second["id"] > first["id"]
