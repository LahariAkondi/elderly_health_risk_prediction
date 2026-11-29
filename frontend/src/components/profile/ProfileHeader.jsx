import { ClipboardPlus, Database, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Avatar } from "../ui/Avatar.jsx";
import { Button } from "../ui/Button.jsx";
import { Menu } from "../ui/Menu.jsx";
import { formatDate } from "../../lib/format.js";

export function ProfileHeader({ patient, onDelete }) {
  const navigate = useNavigate();
  return (
    <div className="mb-6 flex flex-col gap-5 lg:mb-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        <div className="scale-125 sm:scale-[1.45] sm:mx-2">
          <Avatar name={patient.name} />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="truncate text-[24px] leading-tight font-semibold text-ink sm:text-[28px]">{patient.name}</h1>
            {patient.isSynthetic && (
              <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[11.5px] font-medium text-ink-3">
                <Database className="size-3" aria-hidden="true" />
                Synthetic record
              </span>
            )}
          </div>
          <p className="tabular mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13.5px] text-ink-2">
            <span>{patient.code}</span>
            <span>{patient.age} years</span>
            <span>{patient.gender}</span>
            <span className="text-ink-3">Registered {formatDate(patient.registeredAt)}</span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button to={`/patients/${patient.id}/edit`}>
          <Pencil aria-hidden="true" />
          Edit details
        </Button>
        <Button variant="primary" to={`/assessments/new?patient=${patient.id}`}>
          <ClipboardPlus aria-hidden="true" />
          New assessment
        </Button>
        <div className="rounded-control border border-line-strong bg-surface">
          <Menu
            label="More actions"
            trigger={<MoreHorizontal className="size-4" />}
            items={[
              { label: "Edit details", icon: Pencil, onSelect: () => navigate(`/patients/${patient.id}/edit`) },
              { label: "Delete patient", icon: Trash2, tone: "danger", onSelect: onDelete },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
