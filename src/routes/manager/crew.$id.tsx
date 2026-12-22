import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";
import { idInput } from "@/src/lib/db/id";

export const Route = createFileRoute("/manager/crew/$id")({
  beforeLoad: async ({ params, abortController }) => {
    if (!idInput.safeParse(params.id).success) throw notFound();
    const result = await listCrewFn({ signal: abortController.signal });
    if (result.status === "sign-in") {
      throw redirect({ to: "/signin", search: { crewId: params.id }, replace: true });
    }
    const crew = result.crews.find(({ id }) => id === params.id);
    if (!crew) throw notFound();
    throw redirect({
      to: "/manager/crews/$slug",
      params: { slug: crew.slug },
      replace: true,
    });
  },
});
