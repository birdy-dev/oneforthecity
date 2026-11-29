import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { crewSlugInput, saveCrewInput } from "@/src/features/crew/crew-validation";

const savedCrew = z.object({ crew: z.object({ slug: crewSlugInput }) });

export const saveCrewFn = createServerFn({ method: "POST" })
  .validator(saveCrewInput)
  .handler(({ data }) => submitCrewMutation("/update-managed-crew", data, savedCrew));
