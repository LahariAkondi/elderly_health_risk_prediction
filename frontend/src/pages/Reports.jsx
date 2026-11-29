import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, FileText, Search, SearchX, Settings } from "lucide-react";
import { assessmentsApi, settingsApi, USE_MOCK_API } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { useDebounce } from "../hooks/useDebounce.js";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Card, CardHeader } from "../components/ui/Card.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Pagination } from "../components/ui/Pagination.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { AssessmentTable } from "../components/assessments/AssessmentTable.jsx";

const CONTENTS = [
  "Patient information and history",
  "Assessment date, model version and who prepared it",
  "Predicted category, risk index and model scores",
  "Measurements with typical adult ranges",
  "Explanation chart and plain-language summary",
  "General preventive guidance",
  "Synthetic-data and not-for-clinical-use notices",
];
const PAGE_SIZE = 10;

export default function Reports() {
  const { data, error, loading, reload } = useApi(() => assessmentsApi.list({ limit: 2000 }));
  const workspace = useApi(() => settingsApi.get().catch(() => null));
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const dq = useDebounce(q, 150);

  const filtered = useMemo(() => {
    const s = dq.trim().toLowerCase();
    return (data ?? []).filter((a) => !s || a.patient.name.toLowerCase().includes(s) || a.patient.code.toLowerCase().includes(s));
  }, [data, dq]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);

  return (
    <div className="animate-rise">
      <PageHeader title="Reports" description="Download a PDF report for any saved assessment. Reports are generated on demand from the stored result." />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden" aria-labelledby="reports-list-title">
          <CardHeader id="reports-list-title" title="Assessments" description="Newest first" className="pb-4" />
          <div className="border-t border-line px-4 py-3 sm:px-5">
            <div className="relative max-w-xs">
              <label htmlFor="report-search" className="sr-only">
                Search by patient name or ID
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <input
                id="report-search"
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Patient name or ID"
                className="h-9 w-full rounded-control border border-line bg-surface pr-3 pl-9 text-[13.5px] placeholder:text-ink-3 hover:border-line-strong focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
              />
            </div>
          </div>
          <div className="border-t border-line">
            {loading && !data && (
              <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading assessments">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
              </div>
            )}
            {error && <ErrorState title="Couldn't load assessments" error={error} onRetry={reload} />}
            {data && data.length === 0 && (
              <EmptyState icon={FileText} title="No assessments to report on" description="Save an assessment first, then download its report here." />
            )}
            {data && data.length > 0 && filtered.length === 0 && <EmptyState icon={SearchX} title="No assessments match" description="Try a different name or patient ID." />}
            {filtered.length > 0 && (
              <>
                <AssessmentTable items={filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)} />
                <Pagination page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
              </>
            )}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5" aria-labelledby="contents-title">
            <h2 id="contents-title" className="text-[15px] font-semibold text-ink">
              What each report contains
            </h2>
            <ul className="mt-3 space-y-2">
              {CONTENTS.map((c) => (
                <li key={c} className="flex items-start gap-2 text-[13.5px] text-ink-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                  {c}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5" aria-labelledby="branding-title">
            <h2 id="branding-title" className="text-[15px] font-semibold text-ink">
              Report header
            </h2>
            {USE_MOCK_API ? (
              <p className="mt-2 text-[13.5px] text-ink-3">PDF reports need the FastAPI backend. Turn off mock mode to download them.</p>
            ) : (
              <>
                <dl className="mt-3 space-y-2 text-[13.5px]">
                  <div>
                    <dt className="text-[12.5px] text-ink-3">Organisation</dt>
                    <dd className="font-medium text-ink">{workspace.data?.organizationName ?? "…"}</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-ink-3">Prepared by</dt>
                    <dd className="font-medium text-ink">{workspace.data?.preparedBy || "Not set"}</dd>
                  </div>
                </dl>
                <Link to="/settings" className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand hover:text-brand-hover">
                  <Settings className="size-3.5" aria-hidden="true" />
                  Change in Settings
                </Link>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
