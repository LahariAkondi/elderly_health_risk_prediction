import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { authApi } from "../api/auth.js";
import { BrandMark } from "../components/layout/BrandMark.jsx";

const AuthContext = createContext(null);
export const AUTH_EXPIRED_EVENT = "ehr:auth-expired";

/**
 * Session state for the whole app: "loading" | "authenticated" | "anonymous".
 * Any API call that returns 401 fires AUTH_EXPIRED_EVENT (see api/http.js), which signs the UI out.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: "loading", username: null, authEnabled: false });

  const refresh = useCallback(async () => {
    try {
      const me = await authApi.me();
      setState({ status: me.authenticated ? "authenticated" : "anonymous", username: me.username, authEnabled: me.authEnabled });
    } catch {
      // Backend unreachable: let pages show their own connection errors instead of a login loop.
      setState({ status: "authenticated", username: null, authEnabled: false });
    }
  }, []);

  useEffect(() => {
    refresh();
    const onExpired = () => setState((s) => ({ ...s, status: "anonymous", username: null }));
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [refresh]);

  const value = useMemo(
    () => ({
      ...state,
      login: async (username, password) => {
        const me = await authApi.login(username, password);
        setState({ status: "authenticated", username: me.username, authEnabled: me.authEnabled });
      },
      logout: async () => {
        await authApi.logout().catch(() => {});
        setState((s) => ({ ...s, status: "anonymous", username: null }));
      },
    }),
    [state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" aria-busy="true" aria-label="Checking your session">
      <BrandMark className="size-10 animate-pulse" />
    </div>
  );
}

/** Route guard: sends signed-out visitors to /login and back to where they were afterwards. */
export function RequireAuth({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <Splash />;
  if (status === "anonymous") {
    const next = location.pathname + location.search;
    return <Navigate to={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} replace />;
  }
  return children;
}
