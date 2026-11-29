import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, ClipboardList, ClipboardPlus, Info, Loader2, MoreHorizontal, Trash2, UserRound } from "lucide-react";
import { assessmentsApi } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { Breadcrumbs } from "../components/layout/Breadcrumbs.jsx";
import { Card, CardHeader } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Menu } from "../components/ui/Menu.jsx";
import { Modal } from "../components/ui/Modal.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { ClassScores, RiskIndexMeter } from "../components/assessments/ResultVisuals.jsx";
import { ExplanationChart, explanationSentence } from "../components/assessments/ExplanationChart.jsx";
import { GuidanceList } from "../components/assessments/GuidanceList.jsx";
import { ReportButton } from "../components/assessments/ReportButton.jsx";
import { RISK } from "../lib/risk.js";
import { formatDate, formatTime } from "../lib/format.js";
import { rangeStatus } from "../lib/measurements.js";

const FLAG_LABELS = {
  has_hypertension: "Hypertension",
  has_diabetes: "Diabetes",
  has_heart_disease: "Heart disease",
  has_lung_disease: "Chronic lung disease",
  has_stroke_history: "Previous stroke",
  has_ckd: "Chronic kidney disease",
  has_cognitive_impairment: "Cognitive impairment",
  has_arthritis: "Arthritis",
  has_osteoporosis: "Osteoporosis",
};

function Change({ a }) {
  if (!a.previous) return <p className="text-[13px] text-ink-3">First assessment for this patient</p>;
  const diff = a.riskIndex - a.previous.riskIndex;
  const rank = RISK[a.category].rank - RISK[a.previous.category].rank;
  const Icon = diff > 0.5 ? ArrowUp : diff < -0.5 ? ArrowDown : ArrowRight;
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-2">
      <Icon className="size-3.5 text-ink-3" aria-hidden="true" />
      <span>
        {rank === 0 ? `Still ${RISK[a.category].label.toLowerCase()}` : `${rank > 0 ? "Up" : "Down"} from ${RISK[a.previous.category].label.toLowerCase()}`}
        <span className="text-ink-3">, index {diff >= 0 ? "+" : "−"}
        {Math.abs(diff).toFixed(0)} since{" "}
        <Link to={`/assessments/${a.previous.id}`} className="font-medium text-brand hover:text-brand-hover">
          {formatDate(a.previous.assessedAt)}
        </Link>
        </span>
      </span>
    </p>
  );
}

function Reading({ label, value, status }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-[13px] text-ink-3">{label}</dt>
      <dd className="tabular text-right text-[13.5px] font-medium text-ink">
        {value ?? <span className="font-normal text-ink-3">Not recorded</span>}
        {status && status !== "within" && (
          <span className="ml-1.5 text-[12px] font-medium text-risk-moderate-ink">{status === "above" ? "above" : "below"} typical</span>
        )}
      </dd>
    </div>
  );
}

function InputSummary({ a }) {
  const v = a.vitals;
  const m = a.modelInput;
  const flags = Object.entries(FLAG_LABELS).filter(([k]) => m[k] === 1).map(([, l]) => l);
  const u = (x, unit) => (x == null ? null : `${x} ${unit}`);
  return (
    <div className="grid gap-x-8 sm:grid-cols-2">
      <dl className="divide-y divide-line">
        <Reading label="Blood pressure" value={v.systolic != null ? `${v.systolic}/${v.diastolic} mmHg` : null} status={rangeStatus("systolic", v.systolic)} />
        <Reading label="Heart rate" value={u(v.heartRate, "bpm")} status={rangeStatus("heartRate", v.heartRate)} />
        <Reading label="SpO₂" value={v.spo2 != null ? `${v.spo2}%` : null} status={rangeStatus("spo2", v.spo2)} />
        <Reading label="Blood glucose" value={u(v.glucose, "mg/dL")} status={rangeStatus("glucose", v.glucose)} />
        <Reading label="Weight / BMI" value={v.weightKg != null ? `${v.weightKg} kg, BMI ${v.bmi}` : null} status={rangeStatus("bmi", v.bmi)} />
        <Reading label="Sleep" value={u(v.sleepHours, "h/night")} status={rangeStatus("sleepHours", v.sleepHours)} />
      </dl>
      <dl className="divide-y divide-line">
        <Reading label="Age, gender" value={`${m.age}, ${m.gender}`} />
        <Reading label="Falls, past 12 months" value={v.falls12m} />
        <Reading label="Activity level" value={v.activity} />
        <Reading label="Medications" value={m.medication_count} />
        <Reading label="Smoking, alcohol" value={`${m.smoking_status}, ${m.alcohol_use}`} />
        <Reading label="Living situation" value={`${m.lives_alone ? "Lives alone" : "Lives with others"}${m.uses_mobility_aid ? ", mobility aid" : ""}`} />
      </dl>
      <div className="mt-3 sm:col-span-2">
        <p className="text-[13px] text-ink-3">
          Conditions used by the model ({m.condition_count} recorded in total)
        </p>
        <p className="mt-1.5 flex flex-wrap gap-1.5">
          {flags.length === 0 && <span className="text-[13px] text-ink-2">None of the tracked conditions</span>}
          {flags.map((f) => (
            <span key={f} className="rounded-full bg-sunken px-2.5 py-0.5 text-[12.5px] font-medium text-ink ring-1 ring-line">
              {f}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading assessment" className="space-y-5">
      <Skeleton className="h-8 w-72" />
      <div className="grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-[260px] rounded-card lg:col-span-7" />
        <Skeleton className="h-[260px] rounded-card lg:col-span-5" />
      </div>
      <Skeleton className="h-[420px] rounded-card" />
    </div>
  );
}

export default function AssessmentResult() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: a, error, loading, reload } = useApi(() => assessmentsApi.get(id), [id]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const cancelRef = useRef(null);

  if (loading && !a) return <ResultSkeleton />;
  if (error?.isNotFound) {
    return (
      <Card>
        <EmptyState
          icon={ClipboardList}
          title="Assessment not found"
          description="It may have been deleted, or the link is out of date."
          action={<Button to="/patients">Back to patients</Button>}
        />
      </Card>
    );
  }
  if (error) {
    return (
      <Card>
        <ErrorState title="Couldn't load this assessment" error={error} onRetry={reload} />
      </Card>
    );
  }

  const meta = RISK[a.category];
  const Icon = meta.icon;

  async function remove() {
    setDeleting(true);
    try {
      await assessmentsApi.remove(a.id);
      toast.success("Assessment deleted", `${a.patient.name}'s assessment from ${formatDate(a.assessedAt)} was removed.`);
      navigate(`/patients/${a.patient.id}`, { replace: true });
    } catch (err) {
      toast.error("Couldn't delete the assessment", err.message);
      setDeleting(false);
      setConfirm(false);
    }
  }

  return (
    <div className="animate-rise">
      <Breadcrumbs
        items={[
          { label: "Patients", to: "/patients" },
          { label: a.patient.name, to: `/patients/${a.patient.id}` },
          { label: `Assessment, ${formatDate(a.assessedAt)}` },
        ]}
      />

      <div className="mb-6 flex flex-col gap-4 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[13px] text-ink-3">
            Assessed {formatDate(a.assessedAt)} at {formatTime(a.assessedAt)}
          </p>
          <h1 className="mt-1 text-[24px] leading-tight font-semibold text-ink sm:text-[28px]">Risk assessment for {a.patient.name}</h1>
          <p className="tabular mt-1 text-[13.5px] text-ink-2">
            {a.patient.code}, {a.patient.age} years
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ReportButton assessmentId={a.id} />
          <Button to={`/patients/${a.patient.id}`} className="hidden sm:inline-flex">
            <UserRound aria-hidden="true" />
            Patient profile
          </Button>
          <Button variant="primary" to={`/assessments/new?patient=${a.patient.id}`}>
            <ClipboardPlus aria-hidden="true" />
            New assessment
          </Button>
          <div className="rounded-control border border-line-strong bg-surface">
            <Menu
              label="More actions"
              trigger={<MoreHorizontal className="size-4" />}
              items={[{ label: "Delete assessment", icon: Trash2, tone: "danger", onSelect: () => setConfirm(true) }]}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Result */}
        <Card className="p-5 sm:p-6 lg:col-span-7" aria-labelledby="result-title">
          <h2 id="result-title" className="sr-only">
            Result
          </h2>
          <div className={`rounded-control px-5 py-4 ring-1 ring-inset ${meta.badge}`}>
            <p className="text-[13px] font-medium text-ink-2">Predicted risk category</p>
            <p className="mt-1.5 flex items-center gap-2.5 text-[28px] leading-none font-semibold">
              <Icon className="size-7" aria-hidden="true" />
              {meta.long}
            </p>
            <div className="mt-3">
              <Change a={a} />
            </div>
          </div>
          <div className="mt-6">
            <RiskIndexMeter value={a.riskIndex} category={a.category} previous={a.previous?.riskIndex} />
            {a.previous && (
              <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-3">
                <span className="inline-block h-3 w-0.5 rounded-full bg-ink-2" aria-hidden="true" />
                Marker shows the previous assessment ({Math.round(a.previous.riskIndex)})
              </p>
            )}
          </div>
        </Card>

        <Card className="p-5 sm:p-6 lg:col-span-5" aria-labelledby="scores-title">
          <h2 id="scores-title" className="text-[15px] font-semibold text-ink">
            Model scores
          </h2>
          <p className="mt-1 text-[13px] text-ink-3">How strongly the model associates these inputs with each category.</p>
          <div className="mt-5">
            <ClassScores probabilities={a.probabilities} category={a.category} />
          </div>
          <div className="mt-5 space-y-2 border-t border-line pt-4 text-[12.5px] leading-relaxed text-ink-3">
            <p>
              The category is the highest score. The risk index is 50 × Moderate + 100 × High, a single 0–100 summary of
              the same scores.
            </p>
            <p>These are scores from a model trained on synthetic data, not clinical probabilities.</p>
          </div>
        </Card>

        {/* Explanation */}
        <Card className="lg:col-span-7" aria-labelledby="why-title">
          <CardHeader id="why-title" title="Why this result" description="Each factor's effect on the risk index, in points" />
          <div className="px-5 pt-4 pb-5">
            {a.explanation ? (
              <>
                <p className="mb-4 text-[14px] leading-relaxed text-ink">{explanationSentence(a.explanation.contributions)}</p>
                <ExplanationChart explanation={a.explanation} />
                <p className="mt-4 flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-3">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  Computed with SHAP (permutation method). It describes how this model reached its result. It does not mean
                  that changing a factor would change a person's real health risk by that amount.
                </p>
              </>
            ) : (
              <p className="text-[13.5px] text-ink-3">No explanation was stored for this assessment.</p>
            )}
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-5">
          <Card aria-labelledby="guidance-title">
            <CardHeader id="guidance-title" title="General preventive guidance" description="Based on the inputs, not on the model's score" />
            <div className="px-5 pt-4 pb-5">
              <GuidanceList items={a.guidance} />
            </div>
          </Card>
        </div>

        <Card className="lg:col-span-12" aria-labelledby="inputs-title">
          <CardHeader
            id="inputs-title"
            title="Inputs used"
            description="A snapshot of what the model received. Later edits to the patient record don't change it."
          />
          <div className="px-5 pt-3 pb-5">
            <InputSummary a={a} />
            {a.notes && (
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-[13px] text-ink-3">Notes</p>
                <p className="mt-1 text-[13.5px] whitespace-pre-line text-ink">{a.notes}</p>
              </div>
            )}
          </div>
        </Card>
      </div>

      <p className="mt-6 text-[12.5px] text-ink-3">
        {a.disclaimer} Model version <span className="tabular">{a.modelVersion}</span>.
      </p>

      <Modal
        open={confirm}
        onClose={deleting ? () => {} : () => setConfirm(false)}
        dismissible={!deleting}
        size="sm"
        initialFocusRef={cancelRef}
        title="Delete this assessment?"
        description={`The ${formatDate(a.assessedAt)} assessment for ${a.patient.name} will be permanently removed. This can't be undone.`}
        footer={
          <>
            <Button ref={cancelRef} onClick={() => setConfirm(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove} disabled={deleting}>
              {deleting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {deleting ? "Deleting" : "Delete assessment"}
            </Button>
          </>
        }
      />
    </div>
  );
}
