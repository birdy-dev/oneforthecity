import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { crewSlugInput, verifyCrewCodeInput } from "@/src/features/crew/crew-validation";

const verificationResult = z.object({ slug: crewSlugInput.nullable() });

export const verifyCrewCodeFn = createServerFn({ method: "POST" })
  .validator(verifyCrewCodeInput)
  .handler(({ data }) => submitCrewMutation("/verify-crew-code", data, verificationResult));
