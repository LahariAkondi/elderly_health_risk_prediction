import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { UserX, Users } from "lucide-react";
import { patientsApi } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { Breadcrumbs } from "../components/layout/Breadcrumbs.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { ProfileHeader } from "../components/profile/ProfileHeader.jsx";
import { CurrentStatus } from "../components/profile/CurrentStatus.jsx";
import { VitalsTrend } from "../components/profile/VitalsTrend.jsx";
import { AssessmentHistory } from "../components/profile/AssessmentHistory.jsx";
import { ContactCard, LifestyleCard, MedicalHistoryCard } from "../components/profile/HealthDetails.jsx";
import { DeletePatientDialog } from "../components/patients/DeletePatientDialog.jsx";
import { RISK_SOURCE_NOTE } from "../lib/dataSource.js";

function ProfileSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading patient">
      <div className="mb-8 flex items-center gap-4">
        <Skeleton className="size-12 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <Skeleton className="h-[280px] rounded-card" />
          <Skeleton className="h-[300px] rounded-card" />
        </div>
        <div className="space-y-5 lg:col-span-4">
          <Skeleton className="h-[260px] rounded-card" />
          <Skeleton className="h-[240px] rounded-card" />
        </div>
      </div>
    </div>
  );
}

export function PatientNotFound() {
  return (
    <Card className="animate-rise">
      <EmptyState
        icon={UserX}
        title="Patient not found"
        description="This patient may have been deleted, or the link is out of date."
        action={
          <Button to="/patients">
            <Users aria-hidden="true" />
            Back to patients
          </Button>
        }
      />
    </Card>
  );
}

export default function PatientProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data: patient, error, loading, reload } = useApi(() => patientsApi.get(id), [id]);

  if (loading && !patient) return <ProfileSkeleton />;
  if (error?.isNotFound) return <PatientNotFound />;
  if (error) {
    return (
      <Card>
        <ErrorState title="Couldn't load this patient" error={error} onRetry={reload} />
      </Card>
    );
  }

  return (
    <div className="animate-rise">
      <Breadcrumbs items={[{ label: "Patients", to: "/patients" }, { label: patient.name }]} />
      <ProfileHeader patient={patient} onDelete={() => setConfirmDelete(true)} />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-8">
          <CurrentStatus patient={patient} />
          <VitalsTrend assessments={patient.assessments} />
          <AssessmentHistory patient={patient} />
        </div>
        <div className="min-w-0 space-y-5 lg:col-span-4">
          <MedicalHistoryCard patient={patient} />
          <LifestyleCard patient={patient} />
          <ContactCard patient={patient} />
        </div>
      </div>

      <p className="mt-6 text-[12.5px] text-ink-3">
        {RISK_SOURCE_NOTE}
      </p>

      <DeletePatientDialog
        patient={confirmDelete ? patient : null}
        onClose={() => setConfirmDelete(false)}
        onDeleted={() => navigate("/patients", { replace: true })}
      />
    </div>
  );
}
