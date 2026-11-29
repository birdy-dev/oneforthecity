import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders, setResponseHeader } from "@tanstack/react-start/server";
import { isAPIError } from "better-auth/api";

import { getCrewAuth } from "@/src/lib/auth/auth.server";

export const listCrewFn = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  try {
    const { manager, crews } = await getCrewAuth().api.listManagedCrews({
      headers: getRequestHeaders(),
    });
    return { status: "ready", manager, crews } as const;
  } catch (error) {
    if (isAPIError(error) && (error.statusCode === 401 || error.statusCode === 403)) {
      return { status: "sign-in" } as const;
    }
    throw error;
  }
});
