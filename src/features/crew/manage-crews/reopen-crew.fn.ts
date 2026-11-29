import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { reopenCrewInput } from "@/src/features/crew/crew-validation";

export const reopenCrewFn = createServerFn({ method: "POST" })
  .validator(reopenCrewInput)
  .handler(({ data }) =>
    submitCrewMutation("/reopen-crew", data, z.object({ status: z.literal("draft") })),
  );
