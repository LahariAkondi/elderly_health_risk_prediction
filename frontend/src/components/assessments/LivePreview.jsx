import { useEffect, useRef, useState } from "react";
import { CircleAlert, Loader2, Sparkles } from "lucide-react";
import { assessmentsApi } from "../../api/index.js";
import { useDebounce } from "../../hooks/useDebounce.js";
import { RISK } from "../../lib/risk.js";
import { RiskIndexMeter } from "./ResultVisuals.jsx";

/**
 * Debounced what-if preview: calls POST /assessments/preview whenever the readings
 * are valid. Nothing is saved. Stale requests are aborted so results never arrive
 * out of order.
 */
export function LivePreview({ body, ready, previousIndex }) {
  const [state, setState] = useState({ status: "idle", result: null, error: null });
  const key = useDebounce(ready ? JSON.stringify(body) : null, 500);
  const ctrl = useRef(null);

  useEffect(() => {
    if (!key) {
      setState((s) => ({ ...s, status: "idle" }));
      return undefined;
    }
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState((s) => ({ ...s, status: "loading", error: null }));
    assessmentsApi
      .preview(JSON.parse(key), c.signal)
      .then((result) => setState({ status: "done", result, error: null }))
      .catch((error) => {
        if (error?.name !== "AbortError") setState({ status: "error", result: null, error });
      });
    return () => c.abort();
  }, [key]);

  const { status, result, error } = state;
  const meta = result ? RISK[result.category] : null;
  const Icon = meta?.icon;
  const top = result?.explanation?.contributions.filter((c) => Math.abs(c.contribution) >= 1).slice(0, 3) ?? [];

  return (
    <section aria-labelledby="preview-title" aria-live="polite" className="rounded-card border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="preview-title" className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <Sparkles className="size-4 text-brand" aria-hidden="true" />
          Live preview
        </h2>
        {status === "loading" && <Loader2 className="size-4 animate-spin text-ink-3" aria-label="Updating preview" />}
      </div>
      <p className="mt-1 text-[12.5px] text-ink-3">Updates as you type. Not saved until you save the assessment.</p>

      {!ready && !result && (
        <p className="mt-5 rounded-control bg-sunken px-3.5 py-4 text-[13px] text-ink-2 ring-1 ring-line">
          Enter weight, blood pressure and falls to see the model's result.
        </p>
      )}

      {status === "error" && (
        <p role="alert" className="mt-5 flex items-start gap-2 rounded-control bg-risk-high-soft px-3.5 py-3 text-[13px] text-risk-high-ink">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error.message}
        </p>
      )}

      {result && (
        <div className={`mt-5 space-y-5 transition-opacity ${status === "loading" || !ready ? "opacity-50" : ""}`}>
          <div className={`flex items-center gap-2.5 rounded-control px-3.5 py-3 ring-1 ring-inset ${meta.badge}`}>
            <Icon className="size-5" aria-hidden="true" />
            <span className="text-[18px] font-semibold">{meta.long}</span>
          </div>
          <RiskIndexMeter value={result.riskIndex} category={result.category} previous={previousIndex} size="sm" />
          {top.length > 0 && (
            <div>
              <p className="text-[13px] font-medium text-ink-2">Biggest factors</p>
              <ul className="mt-2 space-y-1.5">
                {top.map((c) => (
                  <li key={c.feature} className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate text-ink">
                      {c.label} <span className="text-ink-3">({c.displayValue})</span>
                    </span>
                    <span
                      className="tabular shrink-0 font-semibold"
                      style={{ color: c.contribution > 0 ? RISK.high.color : RISK.low.color }}
                    >
                      {c.contribution > 0 ? "+" : "−"}
                      {Math.abs(c.contribution).toFixed(1)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
