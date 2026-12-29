import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";

import { runAdminCrewMutation } from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { registerAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { registerCrew } from "@/src/features/crew/crew-registration.server";
import { crew } from "@/src/lib/db/schema";

export const registerAdminCrewFn = createServerFn({ method: "POST" })
  .validator(registerAdminCrewInput)
  .handler(({ data }) =>
    runAdminCrewMutation((db) => registerCrew(db, eq(crew.id, data.id), data.categories)),
  );
