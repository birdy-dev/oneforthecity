import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";

import { runAdminCrewMutation } from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { adminCrewIdInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { withdrawCrew } from "@/src/features/crew/crew-registration.server";
import { crew } from "@/src/lib/db/schema";

export const unregisterAdminCrewFn = createServerFn({ method: "POST" })
  .validator(adminCrewIdInput)
  .handler(({ data }) => runAdminCrewMutation((db) => withdrawCrew(db, eq(crew.id, data.id))));
