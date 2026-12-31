import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Mail, MapPin, Pencil, Trash2 } from "lucide-react";

import { Card, CardBody, CardFooter, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { InstagramLink } from "@/src/components/ui/instagram/instagram-link";
import { getAdminCrewFn } from "@/src/features/crew/admin-crews/get-admin-crew.fn";
import { listCrewManagersFn } from "@/src/features/crew/admin-crews/list-crew-managers.fn";
import { CrewCategoryList } from "@/src/features/crew/crew-category-list";
import { crewSlugInput } from "@/src/features/crew/crew-validation";
import { CrewLineup } from "@/src/features/crew/manage-crews/crew-lineup";
import { CrewPhoto } from "@/src/features/crew/manage-crews/crew-photo";
import { isRegistered } from "@/src/routes/admin/crews/-components/admin-crew";
import { useCrewDialogs } from "@/src/routes/admin/crews/-components/use-crew-dialogs";

export const Route = createFileRoute("/admin/crews/$slug")({
  loader: {
    staleReloadMode: "blocking",
    handler: async ({ params }) => {
      if (!crewSlugInput.safeParse(params.slug).success) throw notFound();
      const [result, managers] = await Promise.all([
        getAdminCrewFn({ data: params.slug }),
        listCrewManagersFn(),
      ]);
      if (!result) throw notFound();
      return { ...result, managers };
    },
  },
  head: () => ({ meta: [{ title: "Crew details | One for the City Admin" }] }),
  component: AdminCrewPage,
});

function AdminCrewPage() {
  const { crew, members, managers } = Route.useLoaderData();
  const router = useRouter();
  const navigate = Route.useNavigate();
  const { dialogs, dialog } = useCrewDialogs({
    managers,
    onSaved: async (slug) => {
      if (slug === crew.slug) await router.invalidate({ sync: true });
      else await navigate({ to: "/admin/crews/$slug", params: { slug }, replace: true });
    },
    onDeleted: () => navigate({ to: "/admin/crews", replace: true }),
  });
  const location = [crew.city?.trim(), crew.country?.trim()].filter(Boolean).join(", ");
  const bio = crew.bio?.trim();
  const registered = isRegistered(crew);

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
          <CardHeader className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 font-display text-[1.75rem] leading-tight font-semibold tracking-tight wrap-break-word sm:text-[1.875rem]">
              {crew.name}
            </h1>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => dialogs.edit(crew)}
            >
              <Pencil size={14} aria-hidden="true" />
              Edit crew
            </Button>
          </CardHeader>
          <CardBody className="space-y-3">
            <CrewPhoto
              crewId={crew.id}
              name={crew.name}
              photoUpdatedAt={crew.photoUpdatedAt}
              readOnly
            />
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
          </CardBody>
        </Card>
        <Card>
          <CardHeader>
            <h2 className="text-sm font-medium text-slate-900">Crew Manager</h2>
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
        <CrewLineup members={members} photos={{ crewId: crew.id, readOnly: true }} />
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-sm font-medium text-slate-900">Battle registration</h2>
              {registered && <CrewCategoryList registeredCategories={crew.categories} />}
            </div>
            {registered ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                <BadgeCheck size={18} className="fill-blue-600 text-white" aria-hidden="true" />
                Registered
              </span>
            ) : (
              <Badge>Draft</Badge>
            )}
          </CardHeader>
          <CardFooter className="space-y-2">
            {!registered ? (
              <Button className="w-full" onClick={() => dialogs.register(crew)}>
                Register crew
              </Button>
            ) : (
              <Button variant="ghost" className="w-full" onClick={() => dialogs.unregister(crew)}>
                Withdraw registration
              </Button>
            )}
            <Button
              variant="destructiveGhost"
              className="w-full"
              onClick={() => dialogs.remove(crew)}
            >
              <Trash2 size="1em" aria-hidden="true" />
              Delete crew
            </Button>
          </CardFooter>
        </Card>
      </Container>
      {dialog}
    </main>
  );
}
