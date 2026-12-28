import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ChevronRight, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardBody, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { listAdminCrewsFn } from "@/src/features/crew/admin-crews/list-admin-crews.fn";
import { listCrewManagersFn } from "@/src/features/crew/admin-crews/list-crew-managers.fn";
import { crewCategories, crewCategoryLabels } from "@/src/features/crew/crew-categories";
import { CrewMemberCount } from "@/src/features/crew/crew-member-count";
import type { AdminCrew } from "@/src/routes/admin/crews/-components/admin-crew";
import { isRegistered } from "@/src/routes/admin/crews/-components/admin-crew";
import { CrewActionsMenu } from "@/src/routes/admin/crews/-components/crew-actions-menu";
import type { CrewDialogs } from "@/src/routes/admin/crews/-components/use-crew-dialogs";
import { useCrewDialogs } from "@/src/routes/admin/crews/-components/use-crew-dialogs";

export const Route = createFileRoute("/admin/crews/")({
  loader: {
    // Wait for current data instead of showing the list from before a change.
    staleReloadMode: "blocking",
    handler: async () => {
      const [crews, managers] = await Promise.all([listAdminCrewsFn(), listCrewManagersFn()]);
      return { crews, managers };
    },
  },
  head: () => ({ meta: [{ title: "Crews | One for the City Admin" }] }),
  component: AdminCrewsPage,
});

function AdminCrewsPage() {
  const { crews, managers } = Route.useLoaderData();
  const router = useRouter();
  const refresh = () => router.invalidate({ sync: true });
  const { dialogs, dialog } = useCrewDialogs({ managers, onSaved: refresh, onDeleted: refresh });
  const registered = crews.filter(isRegistered);
  const drafts = crews.filter((crew) => !isRegistered(crew));

  return (
    <main className="flex-auto py-8 sm:py-12">
      <Container className="max-w-3xl space-y-6 text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-[1.75rem] leading-tight font-semibold tracking-tight sm:text-[1.875rem]">
            Crews
          </h1>
          <Button onClick={dialogs.create}>
            <Plus size="1em" aria-hidden="true" />
            Add crew
          </Button>
        </div>
        <CrewListCard
          title="Registered crews"
          crews={registered}
          dialogs={dialogs}
          emptyMessage="No crews have registered yet."
          summary={<CategoryCounts crews={registered} />}
        />
        <CrewListCard
          title="Crews in Draft"
          crews={drafts}
          dialogs={dialogs}
          emptyMessage="No crews in draft."
        />
      </Container>
      {dialog}
    </main>
  );
}

function CategoryCounts({ crews }: { crews: AdminCrew[] }) {
  if (crews.length === 0) return null;
  return (
    <ul aria-label="Registrations by category" className="flex flex-wrap gap-2">
      {crewCategories.map((category) => (
        <li key={category}>
          <Badge className="tabular-nums">
            {crewCategoryLabels[category]}:{" "}
            {crews.filter(({ categories }) => categories.includes(category)).length}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

function CrewListCard({
  title,
  crews,
  dialogs,
  emptyMessage,
  summary,
}: {
  title: string;
  crews: AdminCrew[];
  dialogs: CrewDialogs;
  emptyMessage: string;
  summary?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium text-slate-900">{title}</h2>
          <Badge className="tabular-nums">{crews.length}</Badge>
        </div>
        {summary}
      </CardHeader>
      <CardBody className={crews.length ? "py-2" : undefined}>
        {crews.length ? (
          <ul>
            {crews.map((crew) => (
              <li key={crew.id} className="flex items-center gap-1">
                <CrewRow crew={crew} />
                {isRegistered(crew) && (
                  // Phones have no room for this button, but the actions menu offers it too.
                  <Button
                    variant="destructive"
                    size="sm"
                    className="max-sm:hidden"
                    aria-label={`Unregister ${crew.name}`}
                    onClick={() => dialogs.unregister(crew)}
                  >
                    Unregister
                  </Button>
                )}
                <CrewActionsMenu crew={crew} dialogs={dialogs} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">{emptyMessage}</p>
        )}
      </CardBody>
    </Card>
  );
}

function CrewRow({ crew }: { crew: AdminCrew }) {
  const { slug, name, status, categories, managerName, memberCount } = crew;
  const location = [crew.city?.trim(), crew.country?.trim()].filter(Boolean).join(", ");

  return (
    <Link
      className="-ml-2 flex min-h-11 min-w-0 flex-auto items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm font-normal hover:bg-ui-muted/60 focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden"
      to="/admin/crews/$slug"
      params={{ slug }}
    >
      <span className="min-w-0 space-y-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-medium wrap-break-word">{name}</span>
          {categories.map((category) => (
            <Badge key={category}>{crewCategoryLabels[category]}</Badge>
          ))}
          {status === "submitted" && categories.length === 0 && (
            <Badge variant="ghost">Finalized, no categories</Badge>
          )}
        </span>
        <span className="block text-xs wrap-break-word text-slate-600">
          {[managerName, location].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-3 text-slate-600">
        <CrewMemberCount count={memberCount} />
        <ChevronRight size={16} aria-hidden="true" />
      </span>
    </Link>
  );
}
