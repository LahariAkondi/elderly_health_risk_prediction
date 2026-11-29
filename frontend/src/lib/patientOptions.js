export const GENDERS = ["Female", "Male", "Other"];

export const ACTIVITY_LEVELS = [
  { value: "Sedentary", hint: "Mostly sitting, little walking" },
  { value: "Light", hint: "Short walks, light housework" },
  { value: "Moderate", hint: "Regular brisk walks or exercise" },
  { value: "Active", hint: "Exercise most days" },
];

export const SMOKING_STATUSES = ["Never", "Former", "Current"];
export const ALCOHOL_USE = ["None", "Moderate", "Heavy"];

/** Common conditions offered as quick picks. Others can be typed in. */
export const COMMON_CONDITIONS = [
  "Hypertension",
  "Type 2 diabetes",
  "Coronary artery disease",
  "Heart failure",
  "Atrial fibrillation",
  "COPD",
  "Asthma",
  "Previous stroke",
  "Chronic kidney disease",
  "Osteoarthritis",
  "Osteoporosis",
  "Cognitive impairment",
  "Dementia",
  "Parkinson's disease",
  "Hyperlipidaemia",
  "Hypothyroidism",
  "Depression",
];

export const AGE_FILTERS = [
  { value: "60-69", label: "60–69", min: 60, max: 69 },
  { value: "70-79", label: "70–79", min: 70, max: 79 },
  { value: "80-89", label: "80–89", min: 80, max: 89 },
  { value: "90+", label: "90 and over", min: 90, max: 200 },
];

export const STATUS_FILTERS = [
  { value: "due", label: "Due for reassessment" },
  { value: "never", label: "Not yet assessed" },
  { value: "recent", label: "Assessed in last 45 days" },
];

/** Medication count at or above which the profile shows a polypharmacy note. */
export const POLYPHARMACY_THRESHOLD = 5;
