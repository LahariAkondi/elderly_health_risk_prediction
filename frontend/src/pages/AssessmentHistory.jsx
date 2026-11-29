import { useMemo, useState } from "react";
import { ClipboardList, ClipboardPlus, Search, SearchX, X } from "lucide-react";
import { assessmentsApi } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { useDebounce } from "../hooks/useDebounce.js";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Pagination } from "../components/ui/Pagination.jsx";
import { SegmentedControl } from "../components/ui/SegmentedControl.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { Select } from "../components/forms/controls.jsx";
import { AssessmentTable } from "../components/assessments/AssessmentTable.jsx";
import { RISK, RISK_ORDER } from "../lib/risk.js";
import { daysSince } from "../lib/format.js";

const PAGE_SIZE = 15;
const PERIODS = [
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
];
const CHANGES = [
  { value: "up", label: "Moved up a category" },
  { value: "down", label: "Moved down a category" },
  { value: "same", label: "No change" },
  { value: "first", label: "First assessment" },
];

export function filterAssessments(items, { q, risk, period, change }) {
  const query = q.trim().toLowerCase();
  return items.filter((a) => {
    if (query && !a.patient.name.toLowerCase().includes(query) && !a.patient.code.toLowerCase().includes(query)) return false;
    if (risk !== "all" && a.category !== risk) return false;
    if (period && daysSince(a.assessedAt) > Number(period)) return false;
    if (change) {
      const prev = a.previousCategory;
      const diff = prev ? RISK[a.category].rank - RISK[prev].rank : null;
      if (change === "first" && prev) return false;
      if (change === "up" && !(diff > 0)) return false;
      if (change === "down" && !(diff < 0)) return false;
      if (change === "same" && diff !== 0) return false;
    }
    return true;
  });
}

export default function AssessmentHistory() {
  const { data, error, loading, reload } = useApi(() => assessmentsApi.list({ limit: 2000 }));
  const [q, setQ] = useState("");
  const [risk, setRisk] = useState("all");
  const [period, setPeriod] = useState("");
  const [change, setChange] = useState("");
  const [order, setOrder] = useState("newest");
  const [page, setPage] = useState(1);
  const debouncedQ = useDebounce(q, 150);

  const base = useMemo(() => filterAssessments(data ?? [], { q: debouncedQ, risk: "all", period, change }), [data, debouncedQ, period, change]);
  const filtered = useMemo(() => {
    const list = risk === "all" ? base : base.filter((a) => a.category === risk);
    return order === "oldest" ? [...list].reverse() : list;
  }, [base, risk, order]);
  const counts = { all: base.length, ...Object.fromEntries(RISK_ORDER.map((k) => [k, base.filter((a) => a.category === k).length])) };
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const anyFilter = q || risk !== "all" || period || change;
  const reset = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  return (
    <div className="animate-rise">
      <PageHeader
        title="Assessment history"
        description="Every saved assessment across all patients, newest first. Open one to see its explanation or download its report."
        actions={
          <Button variant="primary" to="/assessments/new">
            <ClipboardPlus aria-hidden="true" />
            New assessment
          </Button>
        }
      />
      <Card className="overflow-hidden">
        {loading && !data && (
          <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading assessments">
            <Skeleton className="h-9 w-full" />
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        )}
        {error && <ErrorState title="Couldn't load assessments" error={error} onRetry={reload} />}
        {data && (
          <>
            <div className="space-y-3 border-b border-line px-4 py-4 sm:px-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative w-full lg:max-w-xs">
                  <label htmlFor="history-search" className="sr-only">
                    Search by patient name or ID
                  </label>
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                  <input
                    id="history-search"
                    type="search"
                    value={q}
                    onChange={(e) => reset(setQ)(e.target.value)}
                    placeholder="Patient name or ID"
                    className="h-9 w-full rounded-control border border-line bg-surface pr-3 pl-9 text-[13.5px] placeholder:text-ink-3 hover:border-line-strong focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
                  />
                </div>
                <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                  <SegmentedControl
                    label="Filter by result"
                    value={risk}
                    onChange={reset(setRisk)}
                    options={[{ value: "all", label: `All ${counts.all}` }, ...RISK_ORDER.map((k) => ({ value: k, label: `${RISK[k].label} ${counts[k]}` }))]}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-[repeat(3,minmax(0,190px))_1fr]">
                <label className="block">
                  <span className="sr-only">Period</span>
                  <Select value={period} onChange={(e) => reset(setPeriod)(e.target.value)} options={PERIODS} placeholder="Any date" className="h-9 text-[13.5px]" />
                </label>
                <label className="block">
                  <span className="sr-only">Change since previous assessment</span>
                  <Select value={change} onChange={(e) => reset(setChange)(e.target.value)} options={CHANGES} placeholder="Any change" className="h-9 text-[13.5px]" />
                </label>
                <label className="block">
                  <span className="sr-only">Order</span>
                  <Select
                    value={order}
                    onChange={(e) => reset(setOrder)(e.target.value)}
                    options={[
                      { value: "newest", label: "Newest first" },
                      { value: "oldest", label: "Oldest first" },
                    ]}
                    className="h-9 text-[13.5px]"
                  />
                </label>
                {anyFilter && (
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setQ("");
                        setRisk("all");
                        setPeriod("");
                        setChange("");
                        setPage(1);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-control px-2.5 text-[13px] font-medium text-ink-2 hover:bg-sunken hover:text-ink"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                      Clear filters
                    </button>
                  </div>
                )}
              </div>
            </div>

            {data.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No assessments yet"
                description="Saved assessments appear here with their result and change since the previous one."
                action={
                  <Button variant="primary" to="/assessments/new">
                    <ClipboardPlus aria-hidden="true" />
                    New assessment
                  </Button>
                }
              />
            ) : visible.length === 0 ? (
              <EmptyState icon={SearchX} title="No assessments match these filters" description="Try a different patient, result or period." />
            ) : (
              <>
                <AssessmentTable items={visible} />
                <Pagination page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
              </>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
