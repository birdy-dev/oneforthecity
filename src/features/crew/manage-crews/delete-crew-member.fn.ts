import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { deleteCrewMemberInput } from "@/src/features/crew/crew-validation";

export const deleteCrewMemberFn = createServerFn({ method: "POST" })
  .validator(deleteCrewMemberInput)
  .handler(({ data }) =>
    submitCrewMutation("/delete-crew-member", data, z.object({ id: z.int() })),
  );
