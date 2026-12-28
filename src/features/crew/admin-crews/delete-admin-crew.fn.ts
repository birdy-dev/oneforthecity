import { createServerFn } from "@tanstack/react-start";

import {
  deleteAdminCrew,
  runAdminCrewMutation,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { adminCrewIdInput } from "@/src/features/crew/admin-crews/admin-crew-validation";

export const deleteAdminCrewFn = createServerFn({ method: "POST" })
  .validator(adminCrewIdInput)
  .handler(({ data }) => runAdminCrewMutation((db) => deleteAdminCrew(db, data.id)));
