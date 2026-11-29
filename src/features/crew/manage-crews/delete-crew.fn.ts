import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { deleteCrewInput } from "@/src/features/crew/crew-validation";

export const deleteCrewFn = createServerFn({ method: "POST" })
  .validator(deleteCrewInput)
  .handler(({ data }) =>
    submitCrewMutation("/delete-crew", data, z.object({ deleted: z.literal(true) })),
  );
