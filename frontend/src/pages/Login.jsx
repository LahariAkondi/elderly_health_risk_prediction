import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { CircleAlert, Eye, EyeOff, FlaskConical, Loader2 } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import { BrandMark } from "../components/layout/BrandMark.jsx";
import { Field, TextInput } from "../components/forms/controls.jsx";

/** Only allow redirects to paths inside this app (never to another site). */
function safeNext(raw) {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

export default function Login() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (status === "authenticated") return <Navigate to={next} replace />;

  async function submit(e) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.status === 401 ? "Incorrect username or password." : err.message);
      setPassword("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="flex items-center gap-3 px-4 py-5 sm:px-10">
          <BrandMark className="size-9 shrink-0" />
          <div className="leading-tight">
            <p className="text-[22px] font-bold tracking-tight text-ink sm:text-[26px]">Elder Health Risk</p>
            <p className="mt-1 text-[14px] text-ink-3 sm:text-[16px]">Explainable health risk prediction for older adults</p>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-12">
        <div className="w-full max-w-[568px] animate-rise rounded-[20px] border border-line bg-surface px-6 py-8 shadow-[0_18px_40px_-12px_rgb(21_34_43/0.14)] sm:px-10 sm:py-10">
          <h1 className="text-center text-[24px] font-semibold text-ink">Sign In</h1>
          <p className="mt-2 text-center text-[15px] text-ink-3">Sign in to record and review patient assessments.</p>

          <form onSubmit={submit} noValidate className="mt-7 space-y-5">
            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-control bg-risk-high-soft px-3 py-2.5 text-[13px] text-risk-high-ink">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}
            <Field label="Username">
              {(aria) => (
                <TextInput
                  {...aria}
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-12! rounded-[12px]! text-[15px]!"
                />
              )}
            </Field>
            <Field label="Password">
              {(aria) => (
                <div className="relative">
                  <TextInput
                    {...aria}
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12! rounded-[12px]! pr-12 text-[15px]!"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute inset-y-0 right-1.5 my-1.5 grid w-9 place-items-center rounded-control text-ink-3 hover:bg-sunken hover:text-ink"
                    aria-label={show ? "Hide password" : "Show password"}
                  >
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
            </Field>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-8 text-[16px] font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-70"
            >
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {busy ? "Signing in" : "Sign In"}
            </button>
          </form>
        </div>
      </main>

      <footer className="border-t border-line">
        <p className="flex items-start gap-2 px-4 py-4 text-[12.5px] leading-relaxed text-ink-3 sm:px-10">
          <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
          Academic prototype. All patients are synthetic, and results are model outputs, not diagnoses.
        </p>
      </footer>
    </div>
  );
}
