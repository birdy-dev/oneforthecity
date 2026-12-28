import { Menu } from "@base-ui/react/menu";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { BadgeCheck, ChevronRight, EllipsisVertical, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Card, CardBody, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Badge, badgeStyles } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { HelpPopover } from "@/src/components/ui/help-popover";
import { crewCategoryLabels } from "@/src/features/crew/crew-categories";
import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import { CrewMemberCount } from "@/src/features/crew/crew-member-count";
import { CreateCrewDialog } from "@/src/features/crew/manage-crews/create-crew-dialog";
import { createCrewFn } from "@/src/features/crew/manage-crews/create-crew.fn";
import { listCrewFn } from "@/src/features/crew/manage-crews/list-crew.fn";
import { useManagerAction } from "@/src/features/crew/manage-crews/use-manager-action";
import { authClient } from "@/src/lib/auth/auth-client";
import { EditManagerNameDialog } from "@/src/routes/manager/-components/edit-manager-name-dialog";

export const Route = createFileRoute("/manager/")({
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ abortController }) => {
      const result = await listCrewFn({ signal: abortController.signal });
      if (result.status === "sign-in") {
        throw redirect({ to: "/signin", reloadDocument: true });
      }
      return { manager: result.manager, crews: result.crews };
    },
  },
  head: () => ({
    meta: [{ title: "Crews you manage | One for the City" }],
  }),
  component: ManagerPage,
});

function ManagerPage() {
  const { manager, crews } = Route.useLoaderData();
  const canCreateCrew = crews.length < maxManagedCrews;
  const navigate = Route.useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const runAction = useManagerAction();

  async function signOut() {
    setSigningOut(true);
    try {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error("Could not sign out. Please try again.");
        return;
      }
      await navigate({ to: "/signin", reloadDocument: true, replace: true });
    } catch {
      toast.error("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }
  return (
    <main className="flex-auto py-12 sm:py-20">
      <Container className="max-w-lg space-y-6 text-slate-900">
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h1 className="text-sm font-medium text-slate-900">Manager account</h1>
            <div className="-my-1 ml-auto flex items-center gap-1">
              <EditManagerNameDialog name={manager.name} disabled={signingOut} />
              <Menu.Root>
                <Menu.Trigger
                  aria-label="Manager account actions"
                  disabled={signingOut}
                  render={<Button variant="ghost" size="icon" className="size-8" />}
                >
                  <EllipsisVertical size={16} aria-hidden="true" />
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Positioner align="end" sideOffset={4} className="z-40">
                    <Menu.Popup className="min-w-32 rounded-md border border-slate-200 bg-ui-background p-1 text-ui-foreground shadow-md outline-none">
                      <Menu.Item
                        onClick={() => void signOut()}
                        className="cursor-pointer rounded-sm px-3 py-2 text-sm outline-none data-highlighted:bg-ui-muted"
                      >
                        Sign out
                      </Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            </div>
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
              <HelpPopover
                label="Crew management limit"
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    className={badgeStyles("muted", "min-h-6 tabular-nums hover:bg-slate-200")}
                    aria-label={`Managing ${crews.length} of ${maxManagedCrews} crews`}
                  >
                    {crews.length}/{maxManagedCrews}
                  </Button>
                }
              >
                You can manage up to {maxManagedCrews} crews
              </HelpPopover>
            </div>
            <CreateCrewDialog
              disabled={!canCreateCrew}
              action={(data) => runAction(createCrewFn({ data }), "add a crew")}
              trigger={
                <Button variant="ghost" size="sm" className="-my-1">
                  <Plus size="1em" aria-hidden="true" />
                  Add a crew
                </Button>
              }
            />
          </CardHeader>
          <CardBody className={crews.length ? "py-2" : undefined}>
            {crews.length ? (
              <ul>
                {crews.map(({ slug, name, status, categories, memberCount }) => (
                  <li key={slug}>
                    <Link
                      className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md py-2.5 pr-4 pl-2 text-sm font-normal hover:bg-ui-muted/60 focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden"
                      to="/manager/crews/$slug"
                      params={{ slug }}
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
                        <CrewMemberCount count={memberCount} />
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
        </Card>
      </Container>
    </main>
  );
}
