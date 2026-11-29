import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { crewMemberIdInput, updateCrewMemberInput } from "@/src/features/crew/crew-validation";

export const updateCrewMemberFn = createServerFn({ method: "POST" })
  .validator(updateCrewMemberInput)
  .handler(({ data }) =>
    submitCrewMutation("/update-crew-member", data, z.object({ id: crewMemberIdInput })),
  );
