import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { createCrewInput, crewSlugInput } from "@/src/features/crew/crew-validation";

const createdCrew = z.object({ slug: crewSlugInput });

export const createCrewFn = createServerFn({ method: "POST" })
  .validator(createCrewInput)
  .handler(({ data }) => submitCrewMutation("/create-crew", data, createdCrew));
