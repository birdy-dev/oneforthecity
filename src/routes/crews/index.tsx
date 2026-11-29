import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { Container } from "@/src/components/blocks/container";
import { ButtonLink } from "@/src/components/ui/button";
import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";

export const Route = createFileRoute("/crews/")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ abortController }) => {
      const result = await listCrewFn({ signal: abortController.signal });
      if (result.status === "sign-in") {
        throw redirect({ to: "/onboard", search: { signIn: true } });
      }
      return result.crews;
    },
  },
  head: () => ({
    meta: [{ title: "Your crews | One for the City" }, { name: "robots", content: "noindex" }],
  }),
  component: CrewsPage,
});

function CrewsPage() {
  const crews = Route.useLoaderData();
  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="max-w-lg space-y-6 text-slate-900">
        <Link className="text-sm font-medium text-blue-700 hover:underline" to="/2027">
          Back to event
        </Link>
        <h1 className="font-display text-5xl font-semibold tracking-tighter text-blue-600">
          Your crews
        </h1>
        {crews.length ? (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {crews.map(({ slug, name }) => (
              <li key={slug}>
                <Link
                  className="block px-4 py-3 font-medium text-blue-700 hover:underline"
                  to="/crews/$crewSlug"
                  params={{ crewSlug: slug }}
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>You haven’t created any crews yet.</p>
        )}
        {crews.length < maxManagedCrews ? (
          <ButtonLink to="/onboard">Create a crew</ButtonLink>
        ) : (
          <p className="text-sm text-slate-600">You can manage up to {maxManagedCrews} crews.</p>
        )}
      </Container>
    </main>
  );
}
