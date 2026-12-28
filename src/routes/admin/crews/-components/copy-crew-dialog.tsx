import { useState } from "react";

import type { ManagerAssignment } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { managerAssignmentInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { CreateCrewDialog } from "@/src/features/crew/manage-crews/create-crew-dialog";
import type { AdminCrew, CrewManager } from "@/src/routes/admin/crews/-components/admin-crew";
import {
  ManagerField,
  toManagerAssignment,
} from "@/src/routes/admin/crews/-components/manager-field";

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
  const [manager, setManager] = useState({ id: source.managerId, name: "", email: "" });

  return (
    <CreateCrewDialog
      title="Copy crew"
      submitLabel="Copy crew"
      submittingLabel="Copying crew…"
      errorMessage="Could not copy the crew. Please try again."
      defaultName={`${source.name.slice(0, 93)} (copy)`}
      defaultOpen
      action={async ({ name }) => {
        const assignment = managerAssignmentInput.safeParse(toManagerAssignment(manager));
        if (!assignment.success) {
          return { ok: false, status: 400, message: assignment.error.issues[0].message };
        }
        return action({ name, manager: assignment.data });
      }}
    >
      <ManagerField managers={managers} value={manager} onChange={setManager} />
      <p className="text-sm text-slate-600">
        The copy is a separate draft with the same details and lineup. It is not registered.
      </p>
    </CreateCrewDialog>
  );
}
