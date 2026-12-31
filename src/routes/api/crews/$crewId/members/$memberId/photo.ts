import { createFileRoute } from "@tanstack/react-router";

import { handleCrewPhoto } from "@/src/features/crew/crew-photo.server";

export const Route = createFileRoute("/api/crews/$crewId/members/$memberId/photo")({
  server: {
    handlers: {
      GET: handleCrewPhoto,
      PUT: handleCrewPhoto,
      DELETE: handleCrewPhoto,
    },
  },
});
