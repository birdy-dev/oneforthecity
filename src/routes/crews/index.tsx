import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { BadgeCheck, ChevronRight, UserRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Card, CardBody, CardFooter, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { crewCategoryLabels } from "@/src/features/crew/crew-categories";
import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import { CreateCrewDialog } from "@/src/features/crew/manage-crews/create-crew-dialog";
import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";
import { authClient } from "@/src/lib/auth/auth-client";

export const Route = createFileRoute("/crews/")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ abortController }) => {
      const result = await listCrewFn({ signal: abortController.signal });
      if (result.status === "sign-in") {
        throw redirect({ to: "/onboard", search: { signIn: true } });
      }
      return { manager: result.manager, crews: result.crews };
    },
  },
  head: () => ({
    meta: [
      { title: "Crews you manage | One for the City" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CrewsPage,
});

function CrewsPage() {
  const { manager, crews } = Route.useLoaderData();
  const canCreateCrew = crews.length < maxManagedCrews;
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
        <div className="text-sm">
          <Link className="font-medium text-blue-700 hover:underline" to="/2027">
            Back to event
          </Link>
        </div>
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h1 className="text-sm font-medium text-slate-900">Manager account</h1>
            <Button
              variant="ghost"
              size="sm"
              className="-my-1"
              disabled={signingOut}
              onClick={() => void signOut()}
            >
              Log out
            </Button>
          </CardHeader>
          <CardBody>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-slate-600">Manager name</dt>
                <dd className="wrap-break-word">{manager.name}</dd>
              </div>
              <div>
                <dt className="text-slate-600">Manager email</dt>
                <dd className="wrap-break-word">{manager.email}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-medium text-slate-900">Crews you manage</h2>
              <Badge className="tabular-nums">
                <span aria-hidden="true">
                  {crews.length}/{maxManagedCrews}
                </span>
                <span className="sr-only">
                  Managing {crews.length} of {maxManagedCrews} crews
                </span>
              </Badge>
            </div>
            <CreateCrewDialog disabled={!canCreateCrew} />
          </CardHeader>
          <CardBody className={crews.length ? "py-2" : undefined}>
            {crews.length ? (
              <ul>
                {crews.map(({ slug, name, status, categories, memberCount }) => (
                  <li key={slug}>
                    <Link
                      className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md py-2.5 pr-4 pl-2 text-sm font-normal hover:bg-ui-muted/60 focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden"
                      to="/crews/$crewSlug"
                      params={{ crewSlug: slug }}
                    >
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="flex min-w-0 items-center gap-1">
                          <span className="min-w-0 wrap-break-word">{name}</span>
                          {status === "submitted" && categories.length > 0 && (
                            <>
                              <BadgeCheck
                                size={18}
                                className="shrink-0 fill-blue-600 text-white"
                                aria-hidden="true"
                              />
                              <span className="sr-only">Registered</span>
                            </>
                          )}
                        </span>
                        {categories.map((category) => (
                          <Badge key={category}>{crewCategoryLabels[category]}</Badge>
                        ))}
                      </span>
                      <span className="flex shrink-0 items-center gap-3 text-slate-600">
                        <span className="flex items-center gap-1 text-xs tabular-nums">
                          <UserRound size={14} aria-hidden="true" />
                          {memberCount}
                          <span className="sr-only">
                            {memberCount === 1 ? " member" : " members"}
                          </span>
                        </span>
                        <ChevronRight size={16} aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>You haven’t created any crews yet.</p>
            )}
          </CardBody>
          {!canCreateCrew && (
            <CardFooter>
              <p className="text-sm text-slate-600">
                You can manage up to {maxManagedCrews} crews.
              </p>
            </CardFooter>
          )}
        </Card>
      </Container>
    </main>
  );
}
