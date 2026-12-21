import { Menu } from "@base-ui/react/menu";
import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  ChevronRight,
  Copy,
  EllipsisVertical,
  Pencil,
  Plus,
  Trash2,
  Undo2,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { Card, CardBody, CardHeader } from "@/src/components/blocks/card";
import { Container } from "@/src/components/blocks/container";
import { Badge } from "@/src/components/ui/badge";
import { Button } from "@/src/components/ui/button";
import { getAdminCrewFn } from "@/src/features/crew/admin-crews/get-admin-crew.fn";
import { listAdminCrewsFn } from "@/src/features/crew/admin-crews/list-admin-crews.fn";
import { crewCategories } from "@/src/features/crew/crew-categories";
import { CrewCategoryBadge } from "@/src/features/crew/crew-category-badge";
import type { AdminCrew } from "@/src/routes/admin/crews/-components/admin-crew";
import {
  copyCrewName,
  isRegistered,
  sortCrews,
  uniqueCrewSlug,
} from "@/src/routes/admin/crews/-components/admin-crew";
import type { CrewFormValues } from "@/src/routes/admin/crews/-components/crew-form-dialog";
import { CrewFormDialog } from "@/src/routes/admin/crews/-components/crew-form-dialog";
import { DeleteCrewDialog } from "@/src/routes/admin/crews/-components/delete-crew-dialog";
import { placeholderCrews } from "@/src/routes/admin/crews/-components/placeholder-crews";
import { UnregisterCrewDialog } from "@/src/routes/admin/crews/-components/unregister-crew-dialog";

export const Route = createFileRoute("/admin/crews/")({
  loader: () => listAdminCrewsFn(),
  head: () => ({ meta: [{ title: "Crews | One for the City Admin" }] }),
  component: AdminCrewsPage,
});

type CrewActions = {
  onEdit: (crew: AdminCrew) => void;
  onCopy: (crew: AdminCrew) => void;
  onUnregister: (crew: AdminCrew) => void;
  onDelete: (crew: AdminCrew) => void;
};

function AdminCrewsPage() {
  const loadedCrews = Route.useLoaderData();
  // Changes stay in the browser until the admin crew server functions exist.
  const [crews, setCrews] = useState(() => sortCrews([...loadedCrews, ...placeholderCrews]));
  const [editor, setEditor] = useState<{ key: number; open: boolean; crew?: AdminCrew }>({
    key: 0,
    open: false,
  });
  const [deleting, setDeleting] = useState<{ open: boolean; crew?: AdminCrew }>({ open: false });
  const [unregistering, setUnregistering] = useState<{ open: boolean; crew?: AdminCrew }>({
    open: false,
  });

  const registered = crews.filter(isRegistered);
  const drafts = crews.filter((crew) => !isRegistered(crew));

  function openEditor(crew?: AdminCrew) {
    setEditor(({ key }) => ({ key: key + 1, open: true, crew }));
  }

  function saveCrew(values: CrewFormValues) {
    const editing = editor.crew;
    if (editing) {
      setCrews((current) =>
        sortCrews(
          current.map((crew) => (crew.slug === editing.slug ? { ...crew, ...values } : crew)),
        ),
      );
    } else {
      setCrews((current) =>
        sortCrews([
          ...current,
          { ...values, slug: uniqueCrewSlug(values.name, current), preview: true },
        ]),
      );
    }
    if (values.status === "draft") toast.success(`${values.name} saved to Crews in Draft.`);
    else toast.success(`${values.name} submitted to Registered crews.`);
  }

  // Registered crews from the database load their lineup the first time it is needed.
  async function withMembers(crew: AdminCrew) {
    if (crew.members) return crew;
    try {
      const result = await getAdminCrewFn({ data: crew.slug });
      const members = result?.members ?? [];
      setCrews((current) =>
        current.map((item) => (item.slug === crew.slug ? { ...item, members } : item)),
      );
      return { ...crew, members };
    } catch {
      toast.error(`Could not load the lineup for ${crew.name}.`);
    }
  }

  async function editCrew(crew: AdminCrew) {
    const loaded = await withMembers(crew);
    if (loaded) openEditor(loaded);
  }

  async function copyCrew(crew: AdminCrew) {
    const source = await withMembers(crew);
    if (!source) return;
    const name = copyCrewName(source.name, crews);
    const members = source.members?.map((member) => ({ ...member, id: crypto.randomUUID() }));
    setCrews((current) =>
      sortCrews([
        ...current,
        { ...source, name, members, slug: uniqueCrewSlug(name, current), preview: true },
      ]),
    );
    toast.success(`Copied as ${name}.`);
  }

  function unregisterCrew() {
    const target = unregistering.crew;
    if (!target) return;
    // Keep the category so the crew can be submitted again without re-entering it.
    setCrews((current) =>
      current.map((crew) => (crew.slug === target.slug ? { ...crew, status: "draft" } : crew)),
    );
    toast.success(`${target.name} moved to Crews in Draft.`);
  }

  function deleteCrew() {
    const target = deleting.crew;
    if (!target) return;
    setCrews((current) => current.filter((crew) => crew.slug !== target.slug));
    toast.success(`${target.name} deleted.`);
  }

  const actions: CrewActions = {
    onEdit: (crew) => void editCrew(crew),
    onCopy: (crew) => void copyCrew(crew),
    onUnregister: (crew) => setUnregistering({ open: true, crew }),
    onDelete: (crew) => setDeleting({ open: true, crew }),
  };

  return (
    <main className="flex-auto py-8 sm:py-12">
      <Container className="max-w-3xl space-y-6 text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-[1.75rem] leading-tight font-semibold tracking-tight sm:text-[1.875rem]">
            Crews
          </h1>
          <Button onClick={() => openEditor()}>
            <Plus size="1em" aria-hidden="true" />
            Add crew
          </Button>
        </div>
        <CrewListCard
          title="Registered crews"
          crews={registered}
          actions={actions}
          emptyMessage="No crews have registered yet."
          summary={<CategoryCounts crews={registered} />}
        />
        <CrewListCard
          title="Crews in Draft"
          crews={drafts}
          actions={actions}
          emptyMessage="No crews in draft."
        />
      </Container>
      <CrewFormDialog
        key={editor.key}
        open={editor.open}
        onOpenChange={(open) => setEditor((current) => ({ ...current, open }))}
        title={editor.crew ? "Edit crew" : "Add crew"}
        crew={editor.crew}
        onSave={saveCrew}
      />
      <UnregisterCrewDialog
        crewName={unregistering.crew?.name}
        open={unregistering.open}
        onOpenChange={(open) => setUnregistering((current) => ({ ...current, open }))}
        onUnregister={unregisterCrew}
      />
      <DeleteCrewDialog
        crewName={deleting.crew?.name}
        open={deleting.open}
        onOpenChange={(open) => setDeleting((current) => ({ ...current, open }))}
        onDelete={deleteCrew}
      />
    </main>
  );
}

function CategoryCounts({ crews }: { crews: AdminCrew[] }) {
  if (crews.length === 0) return null;
  return (
    <ul aria-label="Registrations by category" className="flex flex-wrap gap-2">
      {crewCategories.map((category) => (
        <li key={category}>
          <CrewCategoryBadge category={category} className="tabular-nums">
            : {crews.filter(({ categories }) => categories.includes(category)).length}
          </CrewCategoryBadge>
        </li>
      ))}
    </ul>
  );
}

function CrewListCard({
  title,
  crews,
  actions,
  emptyMessage,
  summary,
}: {
  title: string;
  crews: AdminCrew[];
  actions: CrewActions;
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
              <li key={crew.slug} className="flex items-center gap-1">
                <CrewRow crew={crew} />
                {isRegistered(crew) && (
                  // Phones have no room for this button, so the actions menu offers it there.
                  <Button
                    size="sm"
                    className="bg-red-700 hover:bg-red-800 focus-visible:ring-red-300 max-sm:hidden"
                    aria-label={`Unregister ${crew.name}`}
                    onClick={() => actions.onUnregister(crew)}
                  >
                    Unregister
                  </Button>
                )}
                <CrewActionsMenu crew={crew} actions={actions} />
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

const rowStyles =
  "-ml-2 flex min-h-11 min-w-0 flex-auto items-center justify-between gap-3 rounded-md py-2.5 pr-2 pl-2 text-sm font-normal";

function CrewRow({ crew }: { crew: AdminCrew }) {
  const { slug, name, status, categories, managerName, memberCount, preview } = crew;
  const location = [crew.city?.trim(), crew.country?.trim()].filter(Boolean).join(", ");
  const content = (
    <>
      <span className="min-w-0 space-y-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-medium wrap-break-word">{name}</span>
          {categories.map((category) => (
            <CrewCategoryBadge key={category} category={category} />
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
        {!preview && <ChevronRight size={16} aria-hidden="true" />}
      </span>
    </>
  );

  // Placeholder crews have no detail page yet.
  if (preview) return <div className={rowStyles}>{content}</div>;

  return (
    <Link
      className={cn(
        rowStyles,
        "hover:bg-ui-muted/60 focus-visible:ring-[3px] focus-visible:ring-ui-ring focus-visible:outline-hidden",
      )}
      to="/admin/crews/$slug"
      params={{ slug }}
    >
      {content}
    </Link>
  );
}

const menuItemStyles =
  "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-sm outline-none data-highlighted:bg-ui-muted";

function CrewActionsMenu({ crew, actions }: { crew: AdminCrew; actions: CrewActions }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Actions for ${crew.name}`}
        render={<Button variant="ghost" size="icon" className="size-9 shrink-0" />}
      >
        <EllipsisVertical size={16} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} className="z-40">
          <Menu.Popup className="min-w-36 rounded-md border border-slate-200 bg-ui-background p-1 text-ui-foreground shadow-md outline-none">
            <Menu.Item className={menuItemStyles} onClick={() => actions.onEdit(crew)}>
              <Pencil size={14} aria-hidden="true" />
              Edit
            </Menu.Item>
            <Menu.Item className={menuItemStyles} onClick={() => actions.onCopy(crew)}>
              <Copy size={14} aria-hidden="true" />
              Copy
            </Menu.Item>
            {isRegistered(crew) && (
              <Menu.Item
                className={cn(menuItemStyles, "text-red-700 sm:hidden")}
                onClick={() => actions.onUnregister(crew)}
              >
                <Undo2 size={14} aria-hidden="true" />
                Unregister
              </Menu.Item>
            )}
            <Menu.Item
              className={cn(menuItemStyles, "text-red-700")}
              onClick={() => actions.onDelete(crew)}
            >
              <Trash2 size={14} aria-hidden="true" />
              Delete
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
