/**
 * SYNTHETIC DEMO DATA: not real people.
 *
 * 24 fictional elderly patient profiles used by the Phase 1 frontend while the
 * backend and ML model are not yet built. Names and values are invented, chosen to
 * cover a realistic spread of ages (60–94), vitals, lifestyles and comorbidities.
 *
 * `baseline` holds the most recent measurements; earlier assessments are derived
 * from it in `generateMockDb.js` with small seeded variations.
 */
export const SYNTHETIC_PATIENTS = [
  {
    code: "EHR-0001", name: "Margaret Ellison", age: 78, gender: "Female", heightCm: 158,
    conditions: ["Hypertension", "Osteoarthritis"], medications: ["Amlodipine", "Paracetamol"],
    smoking: "Never", alcohol: "None", livesAlone: true, mobilityAid: false,
    baseline: { weightKg: 64, systolic: 148, diastolic: 86, heartRate: 74, spo2: 96, glucose: 104, activity: "Light", sleepHours: 6.5, falls12m: 1 },
  },
  {
    code: "EHR-0002", name: "Rajesh Iyer", age: 71, gender: "Male", heightCm: 170,
    conditions: ["Type 2 diabetes", "Hypertension"], medications: ["Metformin", "Telmisartan", "Atorvastatin"],
    smoking: "Former", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 79, systolic: 138, diastolic: 84, heartRate: 78, spo2: 97, glucose: 162, activity: "Moderate", sleepHours: 7, falls12m: 0 },
  },
  {
    code: "EHR-0003", name: "Dorothy Kwan", age: 86, gender: "Female", heightCm: 152,
    conditions: ["Heart failure", "Atrial fibrillation", "Chronic kidney disease", "Osteoporosis"],
    medications: ["Furosemide", "Apixaban", "Bisoprolol", "Ramipril", "Alendronate", "Vitamin D"],
    smoking: "Never", alcohol: "None", livesAlone: true, mobilityAid: true,
    baseline: { weightKg: 51, systolic: 108, diastolic: 64, heartRate: 92, spo2: 91, glucose: 118, activity: "Sedentary", sleepHours: 5, falls12m: 3 },
  },
  {
    code: "EHR-0004", name: "Samuel Okafor", age: 64, gender: "Male", heightCm: 178,
    conditions: [], medications: [],
    smoking: "Never", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 76, systolic: 124, diastolic: 78, heartRate: 66, spo2: 98, glucose: 92, activity: "Active", sleepHours: 7.5, falls12m: 0 },
  },
  {
    code: "EHR-0005", name: "Lakshmi Narayanan", age: 82, gender: "Female", heightCm: 150,
    conditions: ["Type 2 diabetes", "Hypertension", "Cognitive impairment"],
    medications: ["Insulin glargine", "Losartan", "Donepezil", "Aspirin", "Atorvastatin"],
    smoking: "Never", alcohol: "None", livesAlone: false, mobilityAid: true,
    baseline: { weightKg: 58, systolic: 156, diastolic: 88, heartRate: 84, spo2: 94, glucose: 214, activity: "Sedentary", sleepHours: 9.5, falls12m: 2 },
  },
  {
    code: "EHR-0006", name: "Henrik Larsen", age: 69, gender: "Male", heightCm: 183,
    conditions: ["Hyperlipidaemia"], medications: ["Rosuvastatin"],
    smoking: "Former", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 88, systolic: 132, diastolic: 82, heartRate: 70, spo2: 97, glucose: 99, activity: "Moderate", sleepHours: 7, falls12m: 0 },
  },
  {
    code: "EHR-0007", name: "Ana Beatriz Costa", age: 74, gender: "Female", heightCm: 160,
    conditions: ["Asthma", "Hypothyroidism"], medications: ["Levothyroxine", "Budesonide inhaler"],
    smoking: "Never", alcohol: "None", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 70, systolic: 128, diastolic: 80, heartRate: 76, spo2: 95, glucose: 101, activity: "Light", sleepHours: 6.5, falls12m: 0 },
  },
  {
    code: "EHR-0008", name: "Walter Brennan", age: 91, gender: "Male", heightCm: 172,
    conditions: ["COPD", "Coronary artery disease", "Hypertension", "Previous stroke"],
    medications: ["Tiotropium", "Salbutamol", "Clopidogrel", "Metoprolol", "Amlodipine", "Simvastatin", "Omeprazole"],
    smoking: "Former", alcohol: "None", livesAlone: false, mobilityAid: true,
    baseline: { weightKg: 61, systolic: 162, diastolic: 90, heartRate: 96, spo2: 89, glucose: 126, activity: "Sedentary", sleepHours: 5.5, falls12m: 2 },
  },
  {
    code: "EHR-0009", name: "Meera Kapoor", age: 66, gender: "Female", heightCm: 157,
    conditions: ["Hypothyroidism"], medications: ["Levothyroxine"],
    smoking: "Never", alcohol: "None", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 60, systolic: 118, diastolic: 74, heartRate: 68, spo2: 98, glucose: 94, activity: "Active", sleepHours: 7.5, falls12m: 0 },
  },
  {
    code: "EHR-0010", name: "George Whitfield", age: 76, gender: "Male", heightCm: 175,
    conditions: ["Type 2 diabetes", "Peripheral neuropathy"], medications: ["Metformin", "Gliclazide", "Pregabalin"],
    smoking: "Current", alcohol: "Heavy", livesAlone: true, mobilityAid: false,
    baseline: { weightKg: 94, systolic: 146, diastolic: 92, heartRate: 88, spo2: 95, glucose: 188, activity: "Sedentary", sleepHours: 6, falls12m: 1 },
  },
  {
    code: "EHR-0011", name: "Yuki Tanaka", age: 80, gender: "Female", heightCm: 148,
    conditions: ["Osteoporosis", "Hypertension"], medications: ["Alendronate", "Calcium + Vit D", "Candesartan"],
    smoking: "Never", alcohol: "None", livesAlone: true, mobilityAid: false,
    baseline: { weightKg: 46, systolic: 136, diastolic: 78, heartRate: 72, spo2: 96, glucose: 97, activity: "Light", sleepHours: 7, falls12m: 1 },
  },
  {
    code: "EHR-0012", name: "Abdul Rahman", age: 73, gender: "Male", heightCm: 168,
    conditions: ["Coronary artery disease", "Type 2 diabetes"], medications: ["Aspirin", "Atorvastatin", "Metformin", "Bisoprolol"],
    smoking: "Former", alcohol: "None", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 82, systolic: 134, diastolic: 80, heartRate: 64, spo2: 96, glucose: 142, activity: "Light", sleepHours: 6.5, falls12m: 0 },
  },
  {
    code: "EHR-0013", name: "Elena Petrova", age: 68, gender: "Female", heightCm: 165,
    conditions: ["Migraine"], medications: ["Sumatriptan (as needed)"],
    smoking: "Former", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 66, systolic: 122, diastolic: 76, heartRate: 70, spo2: 98, glucose: 90, activity: "Moderate", sleepHours: 8, falls12m: 0 },
  },
  {
    code: "EHR-0014", name: "Francis O'Neill", age: 88, gender: "Male", heightCm: 170,
    conditions: ["Parkinson's disease", "Hypertension", "Benign prostatic hyperplasia"],
    medications: ["Levodopa/carbidopa", "Tamsulosin", "Amlodipine", "Laxative"],
    smoking: "Never", alcohol: "None", livesAlone: false, mobilityAid: true,
    baseline: { weightKg: 63, systolic: 102, diastolic: 62, heartRate: 80, spo2: 94, glucose: 108, activity: "Sedentary", sleepHours: 9, falls12m: 4 },
  },
  {
    code: "EHR-0015", name: "Grace Mensah", age: 62, gender: "Female", heightCm: 163,
    conditions: ["Hypertension"], medications: ["Hydrochlorothiazide"],
    smoking: "Never", alcohol: "None", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 74, systolic: 136, diastolic: 84, heartRate: 72, spo2: 98, glucose: 98, activity: "Moderate", sleepHours: 7, falls12m: 0 },
  },
  {
    code: "EHR-0016", name: "Vikram Singh", age: 79, gender: "Male", heightCm: 172,
    conditions: ["COPD", "Hypertension"], medications: ["Tiotropium", "Salbutamol", "Amlodipine"],
    smoking: "Current", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 68, systolic: 150, diastolic: 88, heartRate: 90, spo2: 92, glucose: 112, activity: "Light", sleepHours: 5.5, falls12m: 1 },
  },
  {
    code: "EHR-0017", name: "Ruth Abernathy", age: 94, gender: "Female", heightCm: 150,
    conditions: ["Dementia", "Atrial fibrillation", "Osteoporosis", "Chronic kidney disease"],
    medications: ["Apixaban", "Digoxin", "Memantine", "Calcium + Vit D", "Sertraline", "Paracetamol"],
    smoking: "Never", alcohol: "None", livesAlone: false, mobilityAid: true,
    baseline: { weightKg: 44, systolic: 112, diastolic: 66, heartRate: 98, spo2: 93, glucose: 104, activity: "Sedentary", sleepHours: 10, falls12m: 3 },
  },
  {
    code: "EHR-0018", name: "Thomas Becker", age: 67, gender: "Male", heightCm: 180,
    conditions: ["Gout"], medications: ["Allopurinol"],
    smoking: "Former", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 90, systolic: 130, diastolic: 82, heartRate: 68, spo2: 97, glucose: 103, activity: "Moderate", sleepHours: 7, falls12m: 0 },
  },
  {
    code: "EHR-0019", name: "Priya Raman", age: 75, gender: "Female", heightCm: 155,
    conditions: ["Type 2 diabetes", "Osteoarthritis"], medications: ["Metformin", "Sitagliptin", "Diclofenac gel"],
    smoking: "Never", alcohol: "None", livesAlone: true, mobilityAid: false,
    baseline: { weightKg: 69, systolic: 140, diastolic: 82, heartRate: 78, spo2: 96, glucose: 156, activity: "Light", sleepHours: 6, falls12m: 1 },
  },
  {
    code: "EHR-0020", name: "Joseph Mbeki", age: 84, gender: "Male", heightCm: 174,
    conditions: ["Heart failure", "Type 2 diabetes", "Hypertension"],
    medications: ["Sacubitril/valsartan", "Furosemide", "Empagliflozin", "Bisoprolol", "Spironolactone"],
    smoking: "Former", alcohol: "None", livesAlone: true, mobilityAid: true,
    baseline: { weightKg: 86, systolic: 118, diastolic: 70, heartRate: 86, spo2: 93, glucose: 172, activity: "Sedentary", sleepHours: 5.5, falls12m: 1 },
  },
  {
    code: "EHR-0021", name: "Isabel Fernández", age: 70, gender: "Female", heightCm: 161,
    conditions: ["Hyperlipidaemia", "Osteopenia"], medications: ["Atorvastatin", "Vitamin D"],
    smoking: "Never", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 63, systolic: 126, diastolic: 78, heartRate: 70, spo2: 97, glucose: 96, activity: "Active", sleepHours: 7.5, falls12m: 0 },
  },
  {
    code: "EHR-0022", name: "Chen Wei", age: 81, gender: "Male", heightCm: 166,
    conditions: ["Hypertension", "Previous stroke"], medications: ["Clopidogrel", "Perindopril", "Atorvastatin", "Indapamide"],
    smoking: "Former", alcohol: "None", livesAlone: false, mobilityAid: true,
    baseline: { weightKg: 62, systolic: 144, diastolic: 84, heartRate: 76, spo2: 95, glucose: 110, activity: "Light", sleepHours: 6.5, falls12m: 1 },
  },
  {
    code: "EHR-0023", name: "Patricia Doyle", age: 72, gender: "Female", heightCm: 164,
    conditions: ["Obesity", "Sleep apnoea", "Hypertension"], medications: ["Lisinopril", "CPAP therapy"],
    smoking: "Former", alcohol: "Moderate", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 98, systolic: 142, diastolic: 90, heartRate: 82, spo2: 94, glucose: 118, activity: "Sedentary", sleepHours: 5.5, falls12m: 0 },
  },
  {
    code: "EHR-0024", name: "Arjun Mehta", age: 61, gender: "Male", heightCm: 174,
    conditions: [], medications: ["Multivitamin"],
    smoking: "Never", alcohol: "None", livesAlone: false, mobilityAid: false,
    baseline: { weightKg: 72, systolic: 120, diastolic: 76, heartRate: 64, spo2: 99, glucose: 88, activity: "Active", sleepHours: 7.5, falls12m: 0 },
  },
];
