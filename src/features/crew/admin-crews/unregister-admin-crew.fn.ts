import { createServerFn } from "@tanstack/react-start";

import {
  unregisterAdminCrew,
  runAdminCrewMutation,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { adminCrewIdInput } from "@/src/features/crew/admin-crews/admin-crew-validation";

export const unregisterAdminCrewFn = createServerFn({ method: "POST" })
  .validator(adminCrewIdInput)
  .handler(({ data }) => runAdminCrewMutation((db) => unregisterAdminCrew(db, data.id)));
