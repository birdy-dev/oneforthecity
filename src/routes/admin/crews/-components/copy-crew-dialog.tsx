import type { ManagerAssignment } from "@/src/features/crew/admin-crews/admin-crew-validation";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import { CreateCrewDialog } from "@/src/features/crew/manage-crews/create-crew-dialog";
import type { AdminCrew, CrewManager } from "@/src/routes/admin/crews/-components/admin-crew";
import { ManagerField, useManagerChoice } from "@/src/routes/admin/crews/-components/manager-field";

/** Copies `source` into a separate draft for the chosen manager. */
export function CopyCrewDialog({
  source,
  managers,
  action,
}: {
  source: Pick<AdminCrew, "name" | "managerId">;
  managers: CrewManager[];
  action: (data: { name: string; manager: ManagerAssignment }) => Promise<CrewActionResult>;
}) {
  const owner = managers.find((manager) => manager.id === source.managerId);
  const full = owner && owner.crewCount >= maxManagedCrews;
  const manager = useManagerChoice(full ? "" : owner?.id);

  return (
    <CreateCrewDialog
      title="Duplicate crew"
      submitLabel="Duplicate crew"
      submittingLabel="Duplicating crew…"
      errorMessage="Could not duplicate the crew. Please try again."
      defaultName={`${source.name.slice(0, 93)} (copy)`}
      defaultOpen
      action={async ({ name }) => {
        const assignment = manager.validate();
        if (!assignment) return { ok: false, status: 400, message: "Check the manager details." };
        return action({ name, manager: assignment });
      }}
    >
      {full && (
        <p className="text-sm text-slate-600">
          {owner.name} already manages {maxManagedCrews} crews. Choose another manager.
        </p>
      )}
      <ManagerField managers={managers} fields={manager.fields} />
      <p className="text-sm text-slate-600">
        The new draft keeps the crew details and lineup. Battle registrations are excluded.
      </p>
    </CreateCrewDialog>
  );
}
