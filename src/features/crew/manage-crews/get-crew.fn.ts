import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders, setResponseHeader } from "@tanstack/react-start/server";
import { isAPIError } from "better-auth/api";
import { z } from "zod";

import { getCrewAuth } from "@/src/lib/auth/auth.server";

export const getCrewFn = createServerFn({ method: "GET" })
  .validator(z.string())
  .handler(async ({ data: slug }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    try {
      const { crew, members } = await getCrewAuth().api.getManagedCrew({
        query: { slug },
        headers: getRequestHeaders(),
      });
      return { status: "ready", crew, members } as const;
    } catch (error) {
      if (isAPIError(error)) {
        if (error.statusCode === 401 || error.statusCode === 403)
          return { status: "sign-in" } as const;
        if (error.statusCode === 404 || error.statusCode === 400)
          return { status: "missing" } as const;
      }
      throw error;
    }
  });
