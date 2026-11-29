import { describe, expect, it } from "vitest";
import { assessmentFormFrom, assessmentPayload, validateAssessmentForm } from "../lib/patientSchema.js";
import { explanationSentence } from "../components/assessments/ExplanationChart.jsx";

const current = {
  weightKg: 51, systolic: 108, diastolic: 64, heartRate: 92, spo2: 91, glucose: null,
  activity: "Sedentary", sleepHours: 5, falls12m: 3, bmi: 22.1, source: "assessment",
};

describe("assessment form", () => {
  it("pre-fills from the latest readings and leaves missing ones blank", () => {
    const v = assessmentFormFrom(current);
    expect(v.weightKg).toBe("51");
    expect(v.glucose).toBe("");
    expect(v.notes).toBe("");
    expect(validateAssessmentForm(v)).toEqual({});
  });

  it("requires weight, blood pressure and falls but not the optional readings", () => {
    const e = validateAssessmentForm(assessmentFormFrom(null));
    expect(Object.keys(e).sort()).toEqual(["diastolic", "falls12m", "systolic", "weightKg"]);
    expect(e.systolic).toBe("Enter systolic BP");
  });

  it("still range-checks optional readings when given", () => {
    const v = { ...assessmentFormFrom(current), spo2: "120", heartRate: "abc" };
    const e = validateAssessmentForm(v);
    expect(e.spo2).toMatch(/between 70 and 100/);
    expect(e.heartRate).toMatch(/must be a number/);
  });

  it("builds the API body with nulls for blank optional readings", () => {
    const body = assessmentPayload("75", { ...assessmentFormFrom(current), notes: "  ok  " });
    expect(body).toEqual({
      patientId: 75,
      measurements: { weightKg: 51, systolic: 108, diastolic: 64, heartRate: 92, spo2: 91, glucose: null, activity: "Sedentary", sleepHours: 5, falls12m: 3 },
      notes: "ok",
    });
  });
});

describe("explanationSentence", () => {
  const c = (label, displayValue, contribution) => ({ label, displayValue, contribution });

  it("names the top raising and lowering factors", () => {
    const s = explanationSentence([c("Age", "86 years", 18), c("Falls in past 12 months", "0", -5.3), c("Lives alone", "Yes", 5.2), c("Systolic blood pressure", "108 mmHg", -4.2)]);
    expect(s).toBe(
      "The factors that raised this result most were age (86 years) and lives alone (Yes). " +
        "Falls in past 12 months (0) and systolic blood pressure (108 mmHg) lowered it.",
    );
  });

  it("ignores tiny contributions", () => {
    expect(explanationSentence([c("Age", "61 years", 0.4), c("BMI", "22 kg/m²", -0.2)])).toMatch(/No single factor/);
  });
});
