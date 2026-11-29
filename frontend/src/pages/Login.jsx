import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { CircleAlert, Eye, EyeOff, FlaskConical, Loader2, LogIn } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import { BrandMark } from "../components/layout/BrandMark.jsx";
import { Field, TextInput } from "../components/forms/controls.jsx";
import { Button } from "../components/ui/Button.jsx";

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
    <main className="grid min-h-dvh place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-sm animate-rise">
        <div className="mb-8 flex items-center gap-3">
          <BrandMark className="size-10" />
          <div className="leading-tight">
            <p className="text-[16px] font-semibold text-ink">Elder Health Risk</p>
            <p className="text-[13px] text-ink-3">Prediction system</p>
          </div>
        </div>

        <div className="rounded-card border border-line bg-surface p-6 shadow-[0_1px_2px_rgb(21_34_43/0.04)] sm:p-7">
          <h1 className="text-[22px] font-semibold text-ink">Sign in</h1>
          <p className="mt-1 text-[13.5px] text-ink-3">Use the account set up for this workspace.</p>

          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            {error && (
              <p role="alert" className="flex items-start gap-2 rounded-control bg-risk-high-soft px-3 py-2.5 text-[13px] text-risk-high-ink">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}
            <Field label="Username">
              {(aria) => (
                <TextInput {...aria} autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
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
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute inset-y-0 right-1 my-1 grid w-9 place-items-center rounded-control text-ink-3 hover:bg-sunken hover:text-ink"
                    aria-label={show ? "Hide password" : "Show password"}
                  >
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
            </Field>
            <Button type="submit" variant="primary" disabled={busy} className="h-10 w-full">
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <LogIn aria-hidden="true" />}
              {busy ? "Signing in" : "Sign in"}
            </Button>
          </form>
        </div>

        <p className="mt-5 flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-3">
          <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
          Academic prototype. All patients are synthetic, and results are model outputs, not diagnoses.
        </p>
      </div>
    </main>
  );
}
