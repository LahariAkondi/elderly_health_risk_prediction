// Relative by default: the Vite dev server proxies /api to the FastAPI backend (see vite.config.js).
export const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api/v1").replace(/\/$/, "");

// The FastAPI backend is used by default. Set VITE_USE_MOCK_API=true to run the UI on in-browser mock data.
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === "true";
