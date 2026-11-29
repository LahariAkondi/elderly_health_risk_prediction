import { describe, expect, it } from "vitest";
import { EMPTY_PATIENT_FORM, formToPayload, patientToForm, validatePatientForm } from "../lib/patientSchema.js";

const valid = {
  ...EMPTY_PATIENT_FORM,
  code: "EHR-0100",
  name: "Margaret O'Brien-Hale",
  age: "78",
  gender: "Female",
  heightCm: "158",
  weightKg: "64.5",
  systolic: "142",
  diastolic: "84",
  heartRate: "74",
  spo2: "96",
  glucose: "104",
  activity: "Light",
  sleepHours: "6.5",
  falls12m: "1",
  smoking: "Never",
  alcohol: "None",
};

describe("validatePatientForm", () => {
  it("accepts a complete, plausible patient", () => {
    expect(validatePatientForm(valid)).toEqual({});
  });

  it("requires core fields", () => {
    const e = validatePatientForm(EMPTY_PATIENT_FORM);
    for (const k of ["code", "name", "age", "gender", "heightCm", "weightKg", "systolic", "activity", "smoking", "alcohol"]) {
      expect(e[k], k).toBeTruthy();
    }
  });

  it("rejects patients under 60 with a specific message", () => {
    expect(validatePatientForm({ ...valid, age: "59" }).age).toMatch(/60 and over/);
  });

  it("rejects non-integer ages and fall counts", () => {
    expect(validatePatientForm({ ...valid, age: "70.5" }).age).toMatch(/whole number/);
    expect(validatePatientForm({ ...valid, falls12m: "1.5" }).falls12m).toMatch(/whole number/);
  });

  it("enforces plausibility ranges", () => {
    expect(validatePatientForm({ ...valid, spo2: "101" }).spo2).toMatch(/between 70 and 100/);
    expect(validatePatientForm({ ...valid, heartRate: "abc" }).heartRate).toMatch(/must be a number/);
  });

  it("requires diastolic below systolic", () => {
    expect(validatePatientForm({ ...valid, systolic: "120", diastolic: "120" }).diastolic).toMatch(/lower than systolic/);
  });

  it("checks patient ID format and name characters", () => {
    expect(validatePatientForm({ ...valid, code: "EHR-12" }).code).toMatch(/EHR-0000/);
    expect(validatePatientForm({ ...valid, name: "R2-D2" }).name).toBeTruthy();
  });

  it("validates a single field when asked", () => {
    expect(validatePatientForm({ ...EMPTY_PATIENT_FORM, name: "Ann Lee" }, "name")).toEqual({});
  });

  it("allows optional phone to be blank but validates its format", () => {
    expect(validatePatientForm({ ...valid, phone: "" }).phone).toBeUndefined();
    expect(validatePatientForm({ ...valid, phone: "call me" }).phone).toBeTruthy();
  });
});

describe("form <-> payload conversion", () => {
  it("normalises values and round-trips through the API shape", () => {
    const payload = formToPayload({ ...valid, code: "ehr-0100", name: "  Ann   Lee " });
    expect(payload.code).toBe("EHR-0100");
    expect(payload.name).toBe("Ann Lee");
    expect(payload.measurements.spo2).toBe(96);
    expect(payload.phone).toBeNull();
    const back = patientToForm(payload);
    expect(back.spo2).toBe("96");
    expect(back.code).toBe("EHR-0100");
  });
});
