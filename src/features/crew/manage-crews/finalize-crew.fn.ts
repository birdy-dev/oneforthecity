import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { finalizeCrewInput } from "@/src/features/crew/crew-validation";

export const finalizeCrewFn = createServerFn({ method: "POST" })
  .validator(finalizeCrewInput)
  .handler(({ data }) =>
    submitCrewMutation("/finalize-crew", data, z.object({ status: z.literal("submitted") })),
  );
