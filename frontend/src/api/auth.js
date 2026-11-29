import { USE_MOCK_API } from "./config.js";
import { ApiError } from "./errors.js";
import { request } from "./http.js";

/*
 * Mock mode (the static GitHub Pages demo) has no backend, so sign-in is checked in the browser
 * against VITE_DEMO_USERNAME (one name, or several separated by commas) and VITE_DEMO_PASSWORD_SHA256
 * (a hex SHA-256 of the password every one of those names shares), set at build time. This only keeps casual visitors out; it is not real security, since everything a
 * static site does can be read in its JavaScript. Without those variables, mock mode stays open.
 */
const DEMO_USERS = (import.meta.env.VITE_DEMO_USERNAME || "").split(",").map((u) => u.trim()).filter(Boolean);
const DEMO_HASH = (import.meta.env.VITE_DEMO_PASSWORD_SHA256 || "").trim().toLowerCase();
const DEMO_AUTH = Boolean(DEMO_USERS.length && DEMO_HASH);
const SESSION_KEY = "ehr:demo-session";

async function sha256Hex(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function readSession() {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function writeSession(username) {
  try {
    if (username) sessionStorage.setItem(SESSION_KEY, username);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage blocked: the session just won't survive a reload */
  }
}

const mockAuthApi = {
  me: async () => {
    if (!DEMO_AUTH) return { authEnabled: false, authenticated: true, username: null };
    const saved = readSession();
    const username = DEMO_USERS.includes(saved) ? saved : null;
    return { authEnabled: true, authenticated: Boolean(username), username };
  },
  login: async (username, password) => {
    if (!DEMO_AUTH) return { authEnabled: false, authenticated: true, username: null };
    if (!DEMO_USERS.includes(username) || (await sha256Hex(password)) !== DEMO_HASH) {
      throw new ApiError({ status: 401, code: "INVALID_CREDENTIALS", message: "Incorrect username or password." });
    }
    writeSession(username);
    return { authEnabled: true, authenticated: true, username };
  },
  logout: async () => {
    writeSession(null);
    return { authenticated: false };
  },
};

/** Session endpoints: the FastAPI backend, or the in-browser check above in mock mode. */
export const authApi = USE_MOCK_API
  ? mockAuthApi
  : {
      me: () => request("/auth/me"), //                                         GET  /auth/me
      login: (username, password) => request("/auth/login", { method: "POST", body: { username, password } }), // POST /auth/login
      logout: () => request("/auth/logout", { method: "POST" }), //              POST /auth/logout
    };
