import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Mail, MapPin } from "lucide-react";

import { Card, CardBody, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Badge } from "@/src/components/ui/badge";
import { InstagramLink } from "@/src/components/ui/instagram/instagram-link";
import { getAdminCrewFn } from "@/src/features/crew/admin-crews/get-admin-crew.fn";
import { crewCategoryLabels } from "@/src/features/crew/crew-categories";
import { isCrewSizeEligible, maxCrewMembers } from "@/src/features/crew/crew-limits";
import { crewSlugInput } from "@/src/features/crew/crew-validation";

export const Route = createFileRoute("/admin/crews/$slug")({
  loader: async ({ params }) => {
    if (!crewSlugInput.safeParse(params.slug).success) throw notFound();
    const result = await getAdminCrewFn({ data: params.slug });
    if (!result) throw notFound();
    return result;
  },
  head: () => ({ meta: [{ title: "Crew details | One for the City Admin" }] }),
  component: AdminCrewPage,
});

function AdminCrewPage() {
  const { crew, members } = Route.useLoaderData();
  const location = [crew.city?.trim(), crew.country?.trim()].filter(Boolean).join(", ");
  const bio = crew.bio?.trim();
  const registered = crew.status === "submitted" && crew.categories.length > 0;

  return (
    <main className="flex-auto py-8 sm:py-12">
      <Container className="max-w-xl space-y-4 text-slate-900">
        <div>
          <Link
            className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:underline"
            to="/admin/crews"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            All crews
          </Link>
        </div>
        <Card as="article">
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="min-w-0 font-display text-[1.75rem] leading-tight font-semibold tracking-tight wrap-break-word sm:text-[1.875rem]">
              {crew.name}
            </h1>
            {registered ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                <BadgeCheck size={18} className="fill-blue-600 text-white" aria-hidden="true" />
                Registered
              </span>
            ) : (
              <Badge>{crew.status === "submitted" ? "Finalized, no categories" : "Draft"}</Badge>
            )}
          </CardHeader>
          <CardBody className="space-y-3">
            {(location || crew.instagram) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {location && (
                  <p className="flex min-w-0 items-center gap-2 text-slate-600">
                    <MapPin size={16} aria-hidden="true" className="shrink-0" />
                    <span className="min-w-0 wrap-break-word">{location}</span>
                  </p>
                )}
                <InstagramLink handle={crew.instagram} variant="button" className="max-w-full" />
              </div>
            )}
            {bio && <p className="text-base wrap-break-word whitespace-pre-wrap">{bio}</p>}
            {!location && !bio && !crew.instagram && (
              <p className="text-sm text-slate-600">No bio, location, or Instagram handle.</p>
            )}
            {crew.categories.length > 0 && (
              <ul aria-label="Registered categories" className="flex flex-wrap gap-2">
                {crew.categories.map((category) => (
                  <li key={category}>
                    <Badge className="bg-ui-muted px-3 py-1 text-sm text-inherit">
                      {crewCategoryLabels[category]}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader>
            <h2 className="text-sm font-medium text-slate-900">Crew manager</h2>
          </CardHeader>
          <CardBody>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-slate-600">Name</dt>
                <dd className="wrap-break-word">{crew.managerName}</dd>
              </div>
              <div>
                <dt className="text-slate-600">Email</dt>
                <dd className="wrap-break-word">
                  <a
                    className="inline-flex items-center gap-1.5 text-blue-700 hover:underline"
                    href={`mailto:${crew.managerEmail}`}
                  >
                    <Mail size={14} aria-hidden="true" />
                    {crew.managerEmail}
                  </a>
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>
        <Card>
          <CardHeader className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-medium text-slate-900">Crew lineup</h2>
            <Badge className="tabular-nums">
              {members.length}/{maxCrewMembers} members
              {!isCrewSizeEligible(members.length) && " (below minimum)"}
            </Badge>
          </CardHeader>
          <CardBody className={members.length ? "py-2" : "py-3"}>
            {members.length === 0 ? (
              <p className="text-sm text-slate-600">No crew members yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {members.map(({ id, firstName, lastName, alias, instagram, under16 }) => (
                  <li
                    key={id}
                    className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 py-2.5 text-sm wrap-break-word"
                  >
                    <p className="min-w-0">
                      {firstName}{" "}
                      {alias && (
                        <>
                          (<strong className="font-bold">{alias}</strong>){" "}
                        </>
                      )}
                      {lastName}
                    </p>
                    <InstagramLink handle={instagram} className="min-w-0" />
                    {under16 && <Badge>Under 16</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </Container>
    </main>
  );
}
