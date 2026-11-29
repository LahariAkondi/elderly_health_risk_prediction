import { Link } from "react-router-dom";
import { ClipboardPlus, UserPlus } from "lucide-react";
import { dashboardApi, patientsApi } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Card, CardHeader } from "../components/ui/Card.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { CohortRiskPanel } from "../components/dashboard/CohortRiskPanel.jsx";
import { AttentionList } from "../components/dashboard/AttentionList.jsx";
import { StatTile, MiniBars } from "../components/dashboard/StatTile.jsx";
import { RecentAssessments } from "../components/dashboard/RecentAssessments.jsx";
import { QuickActions } from "../components/dashboard/QuickActions.jsx";
import { AssessmentActivityChart } from "../components/charts/AssessmentActivityChart.jsx";
import { AgeDistributionChart } from "../components/charts/AgeDistributionChart.jsx";
import { PatientTable } from "../components/patients/PatientTable.jsx";
import { formatLongToday, pct } from "../lib/format.js";
import { RISK_SOURCE_NOTE } from "../lib/dataSource.js";
import { REASSESS_AFTER_DAYS, sortPatients } from "../lib/patientFilters.js";

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-[330px] rounded-card lg:col-span-8" />
        <Skeleton className="h-[330px] rounded-card lg:col-span-4" />
      </div>
      <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-card" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-[360px] rounded-card lg:col-span-7" />
        <Skeleton className="h-[360px] rounded-card lg:col-span-5" />
      </div>
    </div>
  );
}

function assessmentTrend(curr, prev) {
  if (!prev) return { direction: "flat", tone: "neutral", text: "No data for prior 30 days" };
  const change = Math.round(((curr - prev) / prev) * 100);
  if (change === 0) return { direction: "flat", tone: "neutral", text: "Same as prior 30 days" };
  return {
    direction: change > 0 ? "up" : "down",
    tone: "neutral",
    text: `${Math.abs(change)}% ${change > 0 ? "more" : "fewer"} than prior 30 days`,
  };
}

export default function Dashboard() {
  const { data, error, loading, reload } = useApi(() => Promise.all([dashboardApi.summary(), patientsApi.list()]));
  const [summary, patients] = data ?? [];

  return (
    <div className="animate-rise">
      <PageHeader
        meta={formatLongToday()}
        title="Overview"
        description="Health risk across your synthetic elderly cohort, based on each patient's most recent assessment."
        actions={
          <>
            <Button to="/patients/new">
              <UserPlus aria-hidden="true" />
              Register patient
            </Button>
            <Button variant="primary" to="/assessments/new" className="lg:hidden">
              <ClipboardPlus aria-hidden="true" />
              New assessment
            </Button>
          </>
        }
      />

      {loading && !data && <DashboardSkeleton />}

      {error && (
        <Card>
          <ErrorState title="Couldn't load the dashboard" error={error} onRetry={reload} />
        </Card>
      )}

      {summary && (
        <div className="space-y-5">
          {/* Row 1: cohort risk + patients needing attention */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <CohortRiskPanel riskCounts={summary.riskCounts} totals={summary.totals} movement={summary.movement} profile={summary.profile} />
            </div>
            <div className="lg:col-span-4">
              <AttentionList patients={summary.attention} />
            </div>
          </div>

          {/* Row 2: KPIs */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label="Registered patients"
              value={summary.totals.patients}
              trend={{
                direction: summary.totals.newPatients30 ? "up" : "flat",
                tone: "neutral",
                text: `${summary.totals.newPatients30} registered in the last 30 days`,
              }}
            />
            <StatTile
              label="Assessments, last 30 days"
              value={summary.totals.assessments30}
              trend={assessmentTrend(summary.totals.assessments30, summary.totals.assessmentsPrev30)}
            >
              <MiniBars values={summary.weeklyActivity.slice(-8).map((w) => w.total)} />
            </StatTile>
            <StatTile
              label="High-risk patients"
              value={summary.totals.highRisk}
              unit={`/ ${summary.totals.assessedPatients}`}
              footnote={`${pct(summary.totals.highRisk, summary.totals.assessedPatients)}% of assessed patients`}
            />
            <StatTile
              label="Due for reassessment"
              value={summary.totals.dueForReassessment}
              footnote={`No assessment in over ${REASSESS_AFTER_DAYS} days`}
            />
          </div>

          {/* Row 3: charts */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7 xl:col-span-8" aria-labelledby="activity-title">
              <CardHeader
                id="activity-title"
                title="Assessment activity"
                description="Assessments per week, by the risk category each one produced"
              />
              <div className="px-5 pt-4 pb-5">
                <AssessmentActivityChart data={summary.weeklyActivity} />
              </div>
            </Card>
            <Card className="lg:col-span-5 xl:col-span-4" aria-labelledby="age-title">
              <CardHeader id="age-title" title="Age distribution" description="Patients by age band and latest risk" />
              <div className="px-5 pt-4 pb-5">
                <AgeDistributionChart data={summary.ageBands} meanAge={summary.meanAge} />
              </div>
            </Card>
          </div>

          {/* Row 4: patients + recent activity */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="overflow-hidden lg:col-span-7 xl:col-span-8" aria-labelledby="patients-title">
              <CardHeader
                id="patients-title"
                title="Patients"
                description="Most recently assessed first"
                className="pb-4"
                action={
                  <Link to="/patients" className="text-[13px] font-medium text-brand hover:text-brand-hover">
                    View all {patients.length}
                  </Link>
                }
              />
              <div className="border-t border-line">
                <PatientTable rows={sortPatients(patients, { key: "assessed", dir: "desc" }).slice(0, 7)} />
              </div>
            </Card>
            <div className="flex flex-col gap-5 lg:col-span-5 xl:col-span-4">
              <RecentAssessments items={summary.recentAssessments.slice(0, 5)} />
              <QuickActions />
            </div>
          </div>

          <p className="pt-2 text-[12.5px] leading-relaxed text-ink-3">
            All records are synthetic and generated for demonstration. {RISK_SOURCE_NOTE}
          </p>
        </div>
      )}
    </div>
  );
}
