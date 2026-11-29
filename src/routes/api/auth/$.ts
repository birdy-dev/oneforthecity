import { createFileRoute } from "@tanstack/react-router";

import { handleCrewAuthRequest } from "@/src/features/crew/auth.server";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: handleCrewAuthRequest,
      POST: handleCrewAuthRequest,
    },
  },
});
