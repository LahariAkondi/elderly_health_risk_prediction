/**
 * Assessments API. Predictions and explanations come only from the FastAPI
 * backend's trained model; mock mode refuses rather than inventing results.
 */
import { USE_MOCK_API } from "./config.js";
import { request } from "./http.js";
import { ApiError } from "./errors.js";

const http = {
  create: (body) => request("/assessments", { method: "POST", body }), // POST   /assessments
  preview: (body, signal) => request("/assessments/preview", { method: "POST", body, signal }), // POST /assessments/preview
  get: (id) => request(`/assessments/${id}`), //                         GET    /assessments/{id}
  list: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ""));
    return request(`/assessments${q.toString() ? `?${q}` : ""}`); //    GET    /assessments
  },
  remove: (id) => request(`/assessments/${id}`, { method: "DELETE" }), // DELETE /assessments/{id}
};

const unavailable = () =>
  Promise.reject(
    new ApiError({
      status: 503,
      code: "MODEL_UNAVAILABLE",
      message: "Assessments need the backend's trained model. Start the API and turn off mock mode (VITE_USE_MOCK_API).",
    }),
  );

const mock = { create: unavailable, preview: unavailable, get: unavailable, list: unavailable, remove: unavailable };

export const assessmentsApi = USE_MOCK_API ? mock : http;
