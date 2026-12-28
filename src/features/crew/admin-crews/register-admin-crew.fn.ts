import { createServerFn } from "@tanstack/react-start";

import {
  registerAdminCrew,
  runAdminCrewMutation,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { registerAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";

export const registerAdminCrewFn = createServerFn({ method: "POST" })
  .validator(registerAdminCrewInput)
  .handler(({ data }) => runAdminCrewMutation((db) => registerAdminCrew(db, data)));
