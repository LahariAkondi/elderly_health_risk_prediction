import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "../ui/Modal.jsx";
import { Button } from "../ui/Button.jsx";
import { useToast } from "../ui/Toast.jsx";
import { patientsApi } from "../../api/index.js";

/**
 * Confirms and performs patient deletion. Focus starts on "Cancel" (the safe action).
 * Calls `onDeleted(patient)` after the API confirms.
 */
export function DeletePatientDialog({ patient, onClose, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const cancelRef = useRef(null);
  const toast = useToast();
  const count = patient?.assessmentCount ?? patient?.assessments?.length ?? 0;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await patientsApi.remove(patient.id);
      toast.success("Patient deleted", `${patient.name} (${patient.code}) and their assessment history were removed.`);
      onDeleted?.(patient);
      onClose();
    } catch (err) {
      setError(err.message || "Couldn't delete this patient. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={Boolean(patient)}
      onClose={busy ? () => {} : onClose}
      dismissible={!busy}
      size="sm"
      initialFocusRef={cancelRef}
      title={patient ? `Delete ${patient.name}?` : ""}
      description={
        patient
          ? `This permanently removes ${patient.code} ${
              count ? `and ${count} ${count === 1 ? "assessment" : "assessments"}` : "and their record"
            }. This can't be undone.`
          : ""
      }
      footer={
        <>
          <Button ref={cancelRef} onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
            {busy ? "Deleting" : "Delete patient"}
          </Button>
        </>
      }
    >
      {error && (
        <p role="alert" className="rounded-control bg-risk-high-soft px-3 py-2 text-[13px] text-risk-high-ink">
          {error}
        </p>
      )}
    </Modal>
  );
}
