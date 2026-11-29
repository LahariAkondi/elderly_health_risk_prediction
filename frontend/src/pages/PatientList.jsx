import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SearchX, UserPlus, Users } from "lucide-react";
import { patientsApi } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { useDebounce } from "../hooks/useDebounce.js";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Card } from "../components/ui/Card.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Pagination } from "../components/ui/Pagination.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { PatientFilters } from "../components/patients/PatientFilters.jsx";
import { PatientTable } from "../components/patients/PatientTable.jsx";
import { DeletePatientDialog } from "../components/patients/DeletePatientDialog.jsx";
import { RISK_ORDER } from "../lib/risk.js";
import { DEFAULT_FILTERS, filterPatients, filtersFromParams, sortFromParams, sortPatients, toParams } from "../lib/patientFilters.js";

const PAGE_SIZE = 10;

function TableSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading patients" className="divide-y divide-line">
      <div className="flex gap-3 px-5 py-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="ml-auto h-9 w-72" />
      </div>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-3.5">
          <Skeleton className="size-8 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="ml-auto h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export default function PatientList() {
  const [params, setParams] = useSearchParams();
  const filters = filtersFromParams(params);
  const sort = sortFromParams(params);
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [pendingDelete, setPendingDelete] = useState(null);

  // Search box is controlled locally so typing stays instant; URL updates are debounced.
  const [q, setQ] = useState(filters.q);
  const debouncedQ = useDebounce(q, 200);
  const effective = useMemo(() => ({ ...filters, q: debouncedQ }), [params, debouncedQ]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, error, loading, reload } = useApi(() => patientsApi.list());

  const update = (nextFilters, nextSort = sort, nextPage = 1) =>
    setParams(toParams(nextFilters, nextSort, nextPage), { replace: true });

  // Debounced search text → URL.
  useEffect(() => {
    if (debouncedQ !== filters.q) update({ ...filters, q: debouncedQ });
  }, [debouncedQ]); // eslint-disable-line react-hooks/exhaustive-deps

  // URL → search box, only for external changes (e.g. the top bar search), never mid-typing.
  const urlQ = filters.q;
  useEffect(() => {
    if (urlQ !== debouncedQ) setQ(urlQ);
  }, [urlQ]); // eslint-disable-line react-hooks/exhaustive-deps

  function onFiltersChange(next) {
    if (next.q !== q) {
      setQ(next.q);
      return;
    }
    update({ ...next, q: debouncedQ });
  }

  const rows = data ?? [];
  const counts = useMemo(() => {
    const base = filterPatients(rows, { ...effective, risk: "all" });
    const c = { all: base.length };
    RISK_ORDER.forEach((k) => (c[k] = base.filter((r) => r.latest?.category === k).length));
    return c;
  }, [rows, effective]);

  const conditionOptions = useMemo(() => [...new Set(rows.flatMap((r) => r.conditions))].sort(), [rows]);
  const filtered = useMemo(() => sortPatients(filterPatients(rows, effective), sort), [rows, effective, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function onSort(key) {
    const next = sort.key === key ? { key, dir: sort.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" };
    update(effective, next, currentPage);
  }

  return (
    <div className="animate-rise">
      <PageHeader
        title="Patients"
        description="Everyone registered in this workspace, with their most recent assessment."
        actions={
          <Button variant="primary" to="/patients/new">
            <UserPlus aria-hidden="true" />
            Register patient
          </Button>
        }
      />
      <Card className="overflow-hidden">
        {loading && !data && <TableSkeleton />}
        {error && <ErrorState title="Couldn't load patients" error={error} onRetry={reload} />}
        {data && (
          <>
            <PatientFilters
              filters={{ ...filters, q }}
              onChange={onFiltersChange}
              onClear={() => {
                setQ("");
                update(DEFAULT_FILTERS, sort);
              }}
              sort={sort}
              onSortChange={(s) => update(effective, s, currentPage)}
              counts={counts}
              conditionOptions={conditionOptions}
            />
            {rows.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No patients registered"
                description="Register a patient to start tracking their health and assessments."
                action={
                  <Button variant="primary" to="/patients/new">
                    <UserPlus aria-hidden="true" />
                    Register patient
                  </Button>
                }
              />
            ) : visible.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="No patients match these filters"
                description="Try a different name or patient ID, or remove some filters."
                action={
                  <Button
                    onClick={() => {
                      setQ("");
                      update(DEFAULT_FILTERS, sort);
                    }}
                  >
                    Clear all filters
                  </Button>
                }
              />
            ) : (
              <>
                <PatientTable rows={visible} sort={sort} onSort={onSort} onDelete={setPendingDelete} detailed />
                <Pagination
                  page={currentPage}
                  pageSize={PAGE_SIZE}
                  total={filtered.length}
                  onPageChange={(p) => {
                    update(effective, sort, p);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              </>
            )}
          </>
        )}
      </Card>

      <DeletePatientDialog patient={pendingDelete} onClose={() => setPendingDelete(null)} onDeleted={reload} />
    </div>
  );
}
