import { createServerFn } from "@tanstack/react-start";

import {
  copyAdminCrew,
  runAdminCrewMutation,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { copyAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";

export const copyAdminCrewFn = createServerFn({ method: "POST" })
  .validator(copyAdminCrewInput)
  .handler(({ data }) => runAdminCrewMutation((db) => copyAdminCrew(db, data)));
