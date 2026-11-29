"""
General preventive guidance.

A fixed, deterministic rule table: each rule looks at the assessment inputs and,
if triggered, adds one general wellness message. Nothing is generated from free
text, and nothing here is a diagnosis or treatment recommendation. Every list ends
with a reminder to discuss results with a qualified healthcare professional.
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

CLOSING = {
    "id": "professional-review",
    "title": "Discuss these results with a healthcare professional",
    "detail": "This is an academic prototype trained on synthetic data. Its results are not a diagnosis. "
              "Share any concerns about health, medicines or safety with a qualified healthcare professional.",
    "trigger": "Always shown",
}


@dataclass(frozen=True)
class Rule:
    id: str
    title: str
    detail: str
    when: Callable[[dict], bool]
    trigger: Callable[[dict], str]


def _n(v, default=None):
    return default if v is None else v


RULES: list[Rule] = [
    Rule(
        "falls",
        "Reduce the chance of falls",
        "Previous falls are one of the strongest signs of future falls. A home safety check (lighting, rugs, "
        "grab rails), well-fitting footwear and balance or strength exercise are commonly recommended.",
        lambda r: _n(r["falls_12m"], 0) >= 1,
        lambda r: f"{int(r['falls_12m'])} fall(s) in the past 12 months",
    ),
    Rule(
        "medication-review",
        "Ask for a medication review",
        "Taking five or more medicines increases the chance of side effects and interactions. "
        "A periodic review with a doctor or pharmacist can check each one is still needed.",
        lambda r: _n(r["medication_count"], 0) >= 5,
        lambda r: f"{int(r['medication_count'])} medications recorded",
    ),
    Rule(
        "oxygen",
        "Follow up on low oxygen saturation",
        "An SpO₂ reading below 95 % is below the typical adult range. Repeat the measurement at rest and "
        "mention persistent low readings, or any breathlessness, to a healthcare professional.",
        lambda r: r["spo2"] is not None and r["spo2"] < 95,
        lambda r: f"SpO₂ {int(r['spo2'])}%",
    ),
    Rule(
        "blood-pressure",
        "Keep an eye on blood pressure",
        "Readings outside the typical range are worth re-checking on different days. Regular monitoring, "
        "less salt, staying active and taking prescribed medicines as directed are common general measures.",
        lambda r: r["systolic_bp"] is not None and (r["systolic_bp"] >= 140 or r["systolic_bp"] < 90
                                                    or _n(r["diastolic_bp"], 70) >= 90),
        lambda r: f"BP {int(r['systolic_bp'])}/{int(_n(r['diastolic_bp'], 0))} mmHg",
    ),
    Rule(
        "glucose",
        "Review blood glucose",
        "A raised glucose reading is worth re-checking. Regular meals, physical activity and following any "
        "existing diabetes plan help keep levels steady.",
        lambda r: r["glucose_mg_dl"] is not None and r["glucose_mg_dl"] >= 140,
        lambda r: f"Glucose {int(r['glucose_mg_dl'])} mg/dL",
    ),
    Rule(
        "activity",
        "Build in gentle, regular activity",
        "Short daily walks, chair-based exercise or balance classes can help maintain strength and "
        "independence. Start gradually and choose activities that feel safe.",
        lambda r: r["activity_level"] in ("Sedentary", "Light"),
        lambda r: f"Activity level: {r['activity_level']}",
    ),
    Rule(
        "sleep",
        "Look at sleep habits",
        "Regularly sleeping less than 6 or more than 9 hours can affect wellbeing. A consistent routine, "
        "daylight exposure and limiting late caffeine are general sleep-hygiene measures.",
        lambda r: r["sleep_hours"] is not None and (r["sleep_hours"] < 6 or r["sleep_hours"] > 9),
        lambda r: f"Sleep {r['sleep_hours']:g} h/night",
    ),
    Rule(
        "smoking",
        "Support to stop smoking",
        "Stopping smoking brings health benefits at any age. Local stop-smoking services and nicotine "
        "replacement can make it easier.",
        lambda r: r["smoking_status"] == "Current",
        lambda r: "Current smoker",
    ),
    Rule(
        "alcohol",
        "Consider cutting down on alcohol",
        "Heavy drinking raises the risk of falls and interacts with many medicines. Reducing intake, or "
        "talking to a professional about it, is worthwhile.",
        lambda r: r["alcohol_use"] == "Heavy",
        lambda r: "Heavy alcohol use",
    ),
    Rule(
        "weight",
        "Check nutrition and weight",
        "A BMI outside the typical range can reflect under-nutrition or excess weight, both of which affect "
        "strength and recovery. A balanced diet with enough protein is generally helpful.",
        lambda r: r.get("bmi") is not None and (r["bmi"] < 18.5 or r["bmi"] >= 30),
        lambda r: f"BMI {r['bmi']:.1f}",
    ),
    Rule(
        "social",
        "Stay connected and plan for help",
        "Living alone, especially after a fall or with memory problems, makes it important to have regular "
        "contact with others and a way to call for help, such as a personal alarm.",
        lambda r: r["lives_alone"] == 1 and (_n(r["falls_12m"], 0) >= 1 or r["has_cognitive_impairment"] == 1
                                             or r["uses_mobility_aid"] == 1),
        lambda r: "Lives alone with falls, memory or mobility concerns",
    ),
]


def guidance_for(model_input: dict, bmi: float | None) -> list[dict]:
    """model_input: raw model row (ml.features.RAW_COLUMNS). Returns ordered guidance items."""
    r = {**model_input, "bmi": bmi}
    items = [
        {"id": rule.id, "title": rule.title, "detail": rule.detail, "trigger": rule.trigger(r)}
        for rule in RULES
        if rule.when(r)
    ]
    if not items:
        items.append({
            "id": "maintain",
            "title": "Keep up current healthy habits",
            "detail": "No inputs were outside the ranges these general tips look for. Regular check-ups, staying "
                      "active and a balanced diet remain worthwhile.",
            "trigger": "No flagged inputs",
        })
    return [*items, CLOSING]
