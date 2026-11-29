import { USE_MOCK_API } from "./config.js";
import { request } from "./http.js";

/** Session endpoints. Mock mode has no backend, so it always counts as signed in. */
export const authApi = USE_MOCK_API
  ? {
      me: async () => ({ authEnabled: false, authenticated: true, username: null }),
      login: async () => ({ authEnabled: false, authenticated: true, username: null }),
      logout: async () => ({ authenticated: false }),
    }
  : {
      me: () => request("/auth/me"), //                                         GET  /auth/me
      login: (username, password) => request("/auth/login", { method: "POST", body: { username, password } }), // POST /auth/login
      logout: () => request("/auth/logout", { method: "POST" }), //              POST /auth/logout
    };
