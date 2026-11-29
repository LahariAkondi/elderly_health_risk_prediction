/**
 * Fetch wrapper for the FastAPI backend. Converts network failures and non-2xx
 * responses into ApiError, including FastAPI's default 422 validation payload.
 */
import { API_BASE_URL } from "./config.js";
import { ApiError } from "./errors.js";

function fastApiValidationToDetails(detail) {
  // FastAPI default: [{ loc: ["body", "measurements", "spo2"], msg: "..." }]
  const out = {};
  for (const item of detail) {
    const field = item.loc?.[item.loc.length - 1];
    if (field && !out[field]) out[field] = item.msg;
  }
  return out;
}

export async function request(path, { method = "GET", body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal,
      headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err; // caller cancelled; not a server problem
    throw new ApiError({
      code: "NETWORK_ERROR",
      message: "Couldn't reach the server. Check that the API is running, then try again.",
    });
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // Session missing or expired: tell the app to show the login page.
    if (res.status === 401 && data?.error?.code === "UNAUTHENTICATED") {
      window.dispatchEvent(new Event("ehr:auth-expired"));
    }
    if (data?.error) throw new ApiError({ status: res.status, ...data.error });
    if (Array.isArray(data?.detail)) {
      throw new ApiError({
        status: res.status,
        code: "VALIDATION_ERROR",
        message: "Some fields need attention.",
        details: fastApiValidationToDetails(data.detail),
      });
    }
    throw new ApiError({ status: res.status, message: data?.detail ?? `Request failed (${res.status}).` });
  }
  return data;
}
