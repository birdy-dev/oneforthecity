import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

import type {
  addCrewMemberInput,
  createCrewInput,
  deleteCrewInput,
  deleteCrewMemberInput,
  finalizeCrewInput,
  reopenCrewInput,
  requestCrewCodeInput,
  saveCrewInput,
  updateCrewMemberInput,
  verifyCrewCodeInput,
} from "@/src/features/crew/crew-validation";
import { getCrewAuth } from "@/src/lib/auth/auth.server";

const authError = z.object({ code: z.string().optional(), message: z.string().optional() });

type CrewMutationData = {
  "/create-crew": z.output<typeof createCrewInput>;
  "/delete-crew": z.output<typeof deleteCrewInput>;
  "/update-managed-crew": z.output<typeof saveCrewInput>;
  "/finalize-crew": z.output<typeof finalizeCrewInput>;
  "/reopen-crew": z.output<typeof reopenCrewInput>;
  "/add-crew-member": z.output<typeof addCrewMemberInput>;
  "/update-crew-member": z.output<typeof updateCrewMemberInput>;
  "/delete-crew-member": z.output<typeof deleteCrewMemberInput>;
  "/request-crew-code": z.output<typeof requestCrewCodeInput>;
  "/verify-crew-code": z.output<typeof verifyCrewCodeInput>;
};

export async function submitCrewMutation<Path extends keyof CrewMutationData, T>(
  path: Path,
  data: CrewMutationData[NoInfer<Path>],
  responseSchema: z.ZodType<T>,
) {
  const request = getRequest();
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  headers.delete("content-length");

  // Keep Better Auth's request validation and rate limits for the same mutations.
  const response = await getCrewAuth().handler(
    new Request(new URL(`/api/auth${path}`, request.url), {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    }),
  );
  const cookies = response.headers.getSetCookie();
  if (cookies.length) setResponseHeader("Set-Cookie", cookies);
  if (response.ok) return { ok: true, data: responseSchema.parse(await response.json()) } as const;

  const error = authError.safeParse(await response.json().catch(() => null)).data;
  return {
    ok: false,
    status: response.status,
    code: error?.code,
    message: response.status >= 500 ? undefined : error?.message,
  } as const;
}
