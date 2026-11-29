import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { patientsApi } from "../api/index.js";
import { useApi } from "../hooks/useApi.js";
import { Breadcrumbs } from "../components/layout/Breadcrumbs.jsx";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { PatientForm } from "../components/patients/PatientForm.jsx";
import { EMPTY_PATIENT_FORM } from "../lib/patientSchema.js";

export default function PatientCreate() {
  const navigate = useNavigate();
  const toast = useToast();
  // A failed suggestion isn't fatal: the user can type an ID.
  const { data, loading } = useApi(() => patientsApi.nextCode().catch(() => ({ code: "" })));
  const initialValues = useMemo(() => (data ? { ...EMPTY_PATIENT_FORM, code: data.code } : null), [data]);

  async function create(payload) {
    const patient = await patientsApi.create(payload);
    toast.success("Patient registered", `${patient.name} was added as ${patient.code}.`);
    navigate(`/patients/${patient.id}`, { replace: true });
  }

  return (
    <div className="animate-rise">
      <Breadcrumbs items={[{ label: "Patients", to: "/patients" }, { label: "Register patient" }]} />
      <PageHeader
        title="Register patient"
        description="Add a new patient aged 60 or over. You can run their first assessment straight after."
      />
      {loading || !initialValues ? (
        <div className="space-y-5 lg:ml-[224px]" aria-busy="true" aria-label="Preparing form">
          <Skeleton className="h-[320px] rounded-card" />
          <Skeleton className="h-[280px] rounded-card" />
        </div>
      ) : (
        <PatientForm mode="create" initialValues={initialValues} onSubmit={create} onCancel={() => navigate("/patients")} />
      )}
    </div>
  );
}
