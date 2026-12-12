import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardBody, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Badge } from "@/src/components/ui/badge";
import { listAdminCrewsFn } from "@/src/features/crew/admin-crews/list-admin-crews.fn";
import { crewCategories, crewCategoryLabels } from "@/src/features/crew/crew-categories";

export const Route = createFileRoute("/admin/crews/")({
  loader: () => listAdminCrewsFn(),
  head: () => ({ meta: [{ title: "Crews | One for the City Admin" }] }),
  component: AdminCrewsPage,
});

type AdminCrew = Awaited<ReturnType<typeof listAdminCrewsFn>>[number];

function isRegistered({ status, categories }: AdminCrew) {
  return status === "submitted" && categories.length > 0;
}

function AdminCrewsPage() {
  const crews = Route.useLoaderData();
  const registered = crews.filter(isRegistered);
  const drafts = crews.filter((crew) => !isRegistered(crew));

  return (
    <main className="flex-auto py-8 sm:py-12">
      <Container className="max-w-3xl space-y-6 text-slate-900">
        <h1 className="font-display text-[1.75rem] leading-tight font-semibold tracking-tight sm:text-[1.875rem]">
          Crews
        </h1>
        <CrewListCard
          title="Registered crews"
          crews={registered}
          emptyMessage="No crews have registered yet."
          summary={<CategoryCounts crews={registered} />}
        />
        <CrewListCard title="Draft crews" crews={drafts} emptyMessage="No draft crews." />
      </Container>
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
  emptyMessage,
  summary,
}: {
  title: string;
  crews: AdminCrew[];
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
              <li key={crew.slug}>
                <CrewRow crew={crew} />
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
      className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md py-2.5 pr-4 pl-2 text-sm font-normal hover:bg-ui-muted/60 focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden"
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
        <span className="flex items-center gap-1 text-xs tabular-nums">
          <UserRound size={14} aria-hidden="true" />
          {memberCount}
          <span className="sr-only">{memberCount === 1 ? " member" : " members"}</span>
        </span>
        <ChevronRight size={16} aria-hidden="true" />
      </span>
    </Link>
  );
}
