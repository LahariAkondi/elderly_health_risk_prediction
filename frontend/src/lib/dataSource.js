import { USE_MOCK_API } from "../api/config.js";

/** One sentence describing where risk results come from, for footers and disclaimers. */
export const RISK_SOURCE_NOTE = USE_MOCK_API
  ? "Running on in-browser mock data: risk categories come from a simple placeholder rule, not the trained model."
  : "Risk categories are outputs of a machine learning model trained on synthetic data. They are not diagnoses or clinically validated probabilities.";
