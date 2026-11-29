from conftest import API, MEASUREMENTS, patient_payload


def new_patient(client):
    return client.post(f"{API}/patients", json=patient_payload()).json()


def assess(client, pid, **m):
    return client.post(f"{API}/assessments", json={"patientId": pid, "measurements": {**MEASUREMENTS, **m}})


def test_assessment_is_predicted_explained_and_saved(client):
    pid = new_patient(client)["id"]
    r = assess(client, pid)
    assert r.status_code == 201, r.text
    a = r.json()
    assert a["category"] in {"low", "moderate", "high"}
    assert abs(sum(a["probabilities"].values()) - 1) < 1e-3
    assert a["category"] == max(a["probabilities"], key=a["probabilities"].get)
    assert 0 <= a["riskIndex"] <= 100
    assert a["modelVersion"] and "not a diagnosis" in a["disclaimer"]

    e = a["explanation"]
    total = e["baseValue"] + sum(c["contribution"] for c in e["contributions"])
    assert abs(total - a["riskIndex"]) < 0.6
    labels = {c["feature"]: c for c in e["contributions"]}
    assert labels["falls_12m"]["displayValue"] == "2"

    ids = [g["id"] for g in a["guidance"]]
    assert "falls" in ids and "oxygen" in ids
    assert ids[-1] == "professional-review"

    # Stored and visible on the patient
    p = client.get(f"{API}/patients/{pid}").json()
    assert p["latest"]["id"] == a["id"] and p["assessmentCount"] == 1
    assert p["current"]["source"] == "assessment"
    assert client.get(f"{API}/assessments/{a['id']}").json()["explanation"] == e


def test_assessment_tracks_previous_category(client):
    pid = new_patient(client)["id"]
    first = assess(client, pid, falls12m=0, spo2=98, activity="Active").json()
    second = assess(client, pid, falls12m=4, spo2=89, activity="Sedentary").json()
    assert second["previousCategory"] == first["category"]
    assert second["previous"] == {"id": first["id"], "category": first["category"], "riskIndex": first["riskIndex"],
                                  "assessedAt": first["assessedAt"]}
    assert second["modelInput"]["falls_12m"] == 4 and second["modelInput"]["age"] == 83
    assert second["riskIndex"] > first["riskIndex"]
    history = client.get(f"{API}/patients/{pid}/assessments").json()
    assert [h["id"] for h in history] == [second["id"], first["id"]]  # newest first


def test_optional_readings_can_be_blank(client):
    pid = new_patient(client)["id"]
    r = assess(client, pid, glucose=None, heartRate=None, sleepHours=None, activity=None)
    assert r.status_code == 201
    glucose = next(c for c in r.json()["explanation"]["contributions"] if c["feature"] == "glucose_mg_dl")
    assert glucose["displayValue"] == "Not recorded"


def test_required_readings_and_ranges_are_validated(client):
    pid = new_patient(client)["id"]
    r = client.post(f"{API}/assessments", json={"patientId": pid, "measurements": {"weightKg": 60, "falls12m": 0}})
    assert r.status_code == 422
    assert r.json()["error"]["details"] == {"systolic": "Enter systolic BP", "diastolic": "Enter diastolic BP"}
    assert assess(client, pid, spo2=40).json()["error"]["details"]["spo2"].startswith("Oxygen saturation must be")
    assert client.post(f"{API}/assessments", json={"patientId": 999, "measurements": MEASUREMENTS}).status_code == 404


def test_future_dates_are_rejected(client):
    pid = new_patient(client)["id"]
    r = client.post(f"{API}/assessments", json={"patientId": pid, "measurements": MEASUREMENTS, "assessedAt": "2999-01-01T00:00:00Z"})
    assert r.status_code == 422 and "assessedAt" in r.json()["error"]["details"]


def test_preview_does_not_save(client):
    pid = new_patient(client)["id"]
    r = client.post(f"{API}/assessments/preview", json={"patientId": pid, "measurements": MEASUREMENTS})
    assert r.status_code == 200
    assert r.json()["explanation"]["contributions"]
    assert client.get(f"{API}/patients/{pid}").json()["assessmentCount"] == 0


def test_same_input_gives_same_result_and_explanation(client):
    pid = new_patient(client)["id"]
    body = {"patientId": pid, "measurements": MEASUREMENTS}
    a = client.post(f"{API}/assessments/preview", json=body).json()
    b = client.post(f"{API}/assessments/preview", json=body).json()
    assert a == b


def test_list_filter_and_delete(client):
    pid = new_patient(client)["id"]
    a = assess(client, pid).json()
    listed = client.get(f"{API}/assessments", params={"patientId": pid}).json()
    assert [x["id"] for x in listed] == [a["id"]]
    assert client.get(f"{API}/assessments", params={"category": "nonsense"}).status_code == 422
    assert client.delete(f"{API}/assessments/{a['id']}").status_code == 204
    assert client.get(f"{API}/assessments/{a['id']}").status_code == 404


def test_deleting_patient_cascades_to_assessments(client):
    pid = new_patient(client)["id"]
    a = assess(client, pid).json()
    client.delete(f"{API}/patients/{pid}")
    assert client.get(f"{API}/assessments/{a['id']}").status_code == 404


def test_without_model_crud_works_but_prediction_is_503(no_model_client):
    c = no_model_client
    assert c.get(f"{API}/health").json()["modelLoaded"] is False
    pid = c.post(f"{API}/patients", json=patient_payload()).json()["id"]
    r = c.post(f"{API}/assessments", json={"patientId": pid, "measurements": MEASUREMENTS})
    assert r.status_code == 503 and r.json()["error"]["code"] == "MODEL_UNAVAILABLE"
    assert c.get(f"{API}/model/info").status_code == 503
