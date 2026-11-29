import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { submitCrewMutation } from "@/src/features/crew/crew-mutations.server";
import { requestCrewCodeInput } from "@/src/features/crew/crew-validation";

const requestResult = z.object({ accepted: z.literal(true) });

export const requestCrewCodeFn = createServerFn({ method: "POST" })
  .validator(requestCrewCodeInput)
  .handler(({ data }) => submitCrewMutation("/request-crew-code", data, requestResult));
