import { createServerFn } from "@tanstack/react-start";

import {
  saveAdminCrew,
  runAdminCrewMutation,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { saveAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";

export const saveAdminCrewFn = createServerFn({ method: "POST" })
  .validator(saveAdminCrewInput)
  .handler(({ data }) => runAdminCrewMutation((db) => saveAdminCrew(db, data)));
