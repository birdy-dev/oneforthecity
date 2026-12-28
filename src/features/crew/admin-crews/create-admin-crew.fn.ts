import { createServerFn } from "@tanstack/react-start";

import {
  createAdminCrew,
  runAdminCrewMutation,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { createAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";

export const createAdminCrewFn = createServerFn({ method: "POST" })
  .validator(createAdminCrewInput)
  .handler(({ data }) => runAdminCrewMutation((db) => createAdminCrew(db, data)));
