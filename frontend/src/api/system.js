/** Settings, model information, PDF reports and demo-data reset (backend only). */
import { API_BASE_URL, USE_MOCK_API } from "./config.js";
import { request } from "./http.js";
import { ApiError } from "./errors.js";

const needsBackend = () =>
  Promise.reject(new ApiError({ status: 503, code: "BACKEND_REQUIRED", message: "This needs the FastAPI backend. Turn off mock mode (VITE_USE_MOCK_API)." }));

export const settingsApi = USE_MOCK_API
  ? { get: needsBackend, update: needsBackend }
  : {
      get: () => request("/settings"), //                                  GET /settings
      update: (body) => request("/settings", { method: "PUT", body }), //  PUT /settings
    };

export const modelApi = USE_MOCK_API ? { info: needsBackend } : { info: () => request("/model/info") }; // GET /model/info

export const adminApi = USE_MOCK_API
  ? { resetDemo: needsBackend }
  : { resetDemo: () => request("/admin/reset-demo", { method: "POST" }) }; // POST /admin/reset-demo

/** URL of an assessment's PDF report (GET /reports/assessments/{id}.pdf). Null in mock mode. */
export function reportUrl(assessmentId, { inline = false } = {}) {
  if (USE_MOCK_API) return null;
  return `${API_BASE_URL}/reports/assessments/${assessmentId}.pdf${inline ? "?inline=true" : ""}`;
}
