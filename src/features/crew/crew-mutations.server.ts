import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

import { getCrewAuth } from "@/src/lib/auth/auth.server";

const authError = z.object({ code: z.string().optional(), message: z.string().optional() });

export async function submitCrewMutation<T>(
  path:
    | "/create-crew"
    | "/update-managed-crew"
    | "/finalize-crew"
    | "/add-crew-member"
    | "/update-crew-member"
    | "/delete-crew-member"
    | "/request-crew-code"
    | "/verify-crew-code",
  data: object,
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
