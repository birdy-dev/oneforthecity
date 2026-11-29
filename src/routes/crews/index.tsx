import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Card, CardBody, CardFooter, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Button } from "@/src/components/ui/button";
import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import { CreateCrewDialog } from "@/src/features/crew/manage-crews/create-crew-dialog";
import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";
import { authClient } from "@/src/lib/auth/auth-client";

export const Route = createFileRoute("/crews/")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  validateSearch: (search): { showAll?: boolean } => ({
    showAll: search.showAll === true ? true : undefined,
  }),
  loaderDeps: ({ search }) => ({ showAll: search.showAll }),
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ abortController, deps }) => {
      const result = await listCrewFn({ signal: abortController.signal });
      if (result.status === "sign-in") {
        throw redirect({ to: "/onboard", search: { signIn: true } });
      }
      const [onlyCrew] = result.crews;
      if (!deps.showAll && result.crews.length === 1 && onlyCrew) {
        throw redirect({
          to: "/crews/$crewSlug",
          params: { crewSlug: onlyCrew.slug },
          replace: true,
        });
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
  const navigate = Route.useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error("Could not log out. Please try again.");
        return;
      }
      await navigate({ to: "/onboard", search: { signIn: true }, replace: true });
    } catch {
      toast.error("Could not log out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }
  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="max-w-lg space-y-6 text-slate-900">
        <div className="flex items-center justify-between gap-4 text-sm">
          <Link className="font-medium text-blue-700 hover:underline" to="/2027">
            Back to event
          </Link>
          <Button variant="link" disabled={signingOut} onClick={() => void signOut()}>
            Log out
          </Button>
        </div>
        <Card>
          <CardHeader>
            <h1 className="font-display text-5xl font-semibold tracking-tighter text-blue-600">
              Your crews
            </h1>
          </CardHeader>
          <CardBody className={crews.length ? "py-0" : undefined}>
            {crews.length ? (
              <ul className="divide-y divide-slate-200">
                {crews.map(({ slug, name }) => (
                  <li key={slug}>
                    <Link
                      className="block py-3 font-medium text-blue-700 hover:underline"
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
          </CardBody>
          <CardFooter>
            {crews.length < maxManagedCrews ? (
              <CreateCrewDialog />
            ) : (
              <p className="text-sm text-slate-600">
                You can manage up to {maxManagedCrews} crews.
              </p>
            )}
          </CardFooter>
        </Card>
      </Container>
    </main>
  );
}
