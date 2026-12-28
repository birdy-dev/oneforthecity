import { createFileRoute } from "@tanstack/react-router";

import { idInput } from "@/src/lib/db/id";

export const Route = createFileRoute("/_manager-auth/signin")({
  validateSearch: (search): { crewId?: string } => {
    const crewId = idInput.safeParse(search.crewId);
    return crewId.success ? { crewId: crewId.data } : {};
  },
  head: () => ({ meta: [{ title: "Crew manager Sign in | One for the City" }] }),
});
