import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { patientsApi } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { Breadcrumbs } from "../components/layout/Breadcrumbs.jsx";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Card } from "../components/ui/Card.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { PatientForm } from "../components/patients/PatientForm.jsx";
import { patientToForm } from "../lib/patientSchema.js";
import { PatientNotFound } from "./PatientProfile.jsx";

export default function PatientEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: patient, error, loading, reload } = useApi(() => patientsApi.get(id), [id]);
  const initialValues = useMemo(() => (patient ? patientToForm(patient) : null), [patient]);

  async function save(payload) {
    const updated = await patientsApi.update(id, payload);
    toast.success("Changes saved", `${updated.name}'s details were updated.`);
    navigate(`/patients/${id}`, { replace: true });
  }

  if (error?.isNotFound) return <PatientNotFound />;

  return (
    <div className="animate-rise">
      <Breadcrumbs
        items={[
          { label: "Patients", to: "/patients" },
          { label: patient?.name ?? "Patient", to: `/patients/${id}` },
          { label: "Edit details" },
        ]}
      />
      <PageHeader
        title="Edit patient details"
        description={patient ? `${patient.name}, ${patient.code}. Assessment history isn't changed by edits here.` : undefined}
      />
      {error && (
        <Card>
          <ErrorState title="Couldn't load this patient" error={error} onRetry={reload} />
        </Card>
      )}
      {loading && !patient && (
        <div className="space-y-5 lg:ml-[224px]" aria-busy="true" aria-label="Loading patient">
          <Skeleton className="h-[320px] rounded-card" />
          <Skeleton className="h-[280px] rounded-card" />
        </div>
      )}
      {initialValues && (
        <PatientForm
          key={patient.id}
          mode="edit"
          initialValues={initialValues}
          onSubmit={save}
          onCancel={() => navigate(`/patients/${id}`)}
        />
      )}
    </div>
  );
}
