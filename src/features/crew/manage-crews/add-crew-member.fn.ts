import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { addCrewMemberInput } from "@/src/features/crew/crew-validation";

export const addCrewMemberFn = createServerFn({ method: "POST" })
  .validator(addCrewMemberInput)
  .handler(({ data }) => submitCrewMutation("/add-crew-member", data, z.object({ id: z.int() })));
