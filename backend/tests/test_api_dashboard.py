from conftest import API


def test_seed_creates_24_synthetic_patients_with_model_results(seeded_client):
    rows = seeded_client.get(f"{API}/patients").json()
    assert len(rows) == 24
    assert all(r["isSynthetic"] for r in rows)
    assert all(1 <= r["assessmentCount"] <= 4 for r in rows)
    model = seeded_client.get(f"{API}/health").json()["modelVersion"]
    assert all(r["latest"]["modelVersion"] == model for r in rows)
    # Varied outcomes, not one category for everyone
    assert len({r["latest"]["category"] for r in rows}) == 3


def test_dashboard_summary_shape_and_consistency(seeded_client):
    d = seeded_client.get(f"{API}/dashboard/summary").json()
    t = d["totals"]
    assert t["patients"] == 24 and t["assessedPatients"] == 24
    assert sum(d["riskCounts"].values()) == t["assessedPatients"]
    assert t["highRisk"] == d["riskCounts"]["high"] == len(d["attention"])
    assert sum(b["total"] for b in d["ageBands"]) == 24
    assert len(d["weeklyActivity"]) == 12 and d["weeklyActivity"][-1]["current"] is True
    for w in d["weeklyActivity"]:
        assert w["low"] + w["moderate"] + w["high"] == w["total"]
    assert len(d["recentAssessments"]) == 7
    assert d["recentAssessments"][0]["assessedAt"] >= d["recentAssessments"][-1]["assessedAt"]
    assert {p["key"] for p in d["profile"]} == {"falls", "meds", "bp", "sedentary"}
    assert t["dueForReassessment"] == len(d["dueForReassessment"])
    assert all(r["daysSinceAssessment"] > 45 for r in d["dueForReassessment"])


def test_model_info(seeded_client):
    info = seeded_client.get(f"{API}/model/info").json()
    assert info["syntheticData"] is True
    assert set(info["cvResults"]) == {"logistic_regression", "random_forest", "hist_gradient_boosting"}
    assert info["modelVersion"] and info["metrics"]["f1Macro"] > 0.6
    assert info["metrics"]["confusionMatrix"]["labels"] == ["low", "moderate", "high"]
    assert info["metrics"]["perClass"]["high"]["recall"] > 0
    assert info["globalImportance"][0]["meanAbsShap"] > 0
