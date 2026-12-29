import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { copyAdminCrewFn } from "@/src/features/crew/admin-crews/copy-admin-crew.fn";
import { createAdminCrewFn } from "@/src/features/crew/admin-crews/create-admin-crew.fn";
import { deleteAdminCrewFn } from "@/src/features/crew/admin-crews/delete-admin-crew.fn";
import { getAdminCrewFn } from "@/src/features/crew/admin-crews/get-admin-crew.fn";
import { registerAdminCrewFn } from "@/src/features/crew/admin-crews/register-admin-crew.fn";
import { saveAdminCrewFn } from "@/src/features/crew/admin-crews/save-admin-crew.fn";
import { unregisterAdminCrewFn } from "@/src/features/crew/admin-crews/unregister-admin-crew.fn";
import { DeleteCrewDialog } from "@/src/features/crew/manage-crews/delete-crew-dialog";
import { FinalizeCrewDialog } from "@/src/features/crew/manage-crews/finalize-crew-dialog";
import { ReopenCrewDialog } from "@/src/features/crew/manage-crews/reopen-crew-dialog";
import type {
  AdminCrew,
  AdminCrewDetails,
  CrewManager,
} from "@/src/routes/admin/crews/-components/admin-crew";
import { CopyCrewDialog } from "@/src/routes/admin/crews/-components/copy-crew-dialog";
import { CrewEditorDialog } from "@/src/routes/admin/crews/-components/crew-editor-dialog";
import { RegistrationCompleteDialog } from "@/src/routes/admin/crews/-components/registration-complete-dialog";

type CrewSummary = Pick<AdminCrew, "id" | "slug" | "name" | "managerId">;

type CrewDialog =
  | { type: "create" }
  | { type: "registered" }
  | { type: "copy" | "unregister" | "delete"; crew: CrewSummary }
  | ({ type: "edit" | "register" } & AdminCrewDetails);

export type CrewDialogs = {
  create: () => void;
  copy: (crew: CrewSummary) => void;
  edit: (crew: CrewSummary) => void;
  register: (crew: CrewSummary) => void;
  unregister: (crew: CrewSummary) => void;
  remove: (crew: CrewSummary) => void;
};

/** Opens the admin crew dialogs and saves their changes. Render `dialog` on the page. */
export function useCrewDialogs({
  managers,
  onSaved,
  onDeleted,
}: {
  managers: CrewManager[];
  /** Refreshes the page after a crew changed. A new name also changes the slug. */
  onSaved: (slug: string) => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const navigate = useNavigate();
  // A new key gives each dialog fresh state while the last one can still animate out.
  const [current, setCurrent] = useState<{ key: number; dialog?: CrewDialog }>({ key: 0 });

  function show(dialog: CrewDialog) {
    setCurrent(({ key }) => ({ key: key + 1, dialog }));
  }

  // Edits start from the saved crew, not from what the page loaded earlier.
  async function showDetails(type: "edit" | "register", crew: CrewSummary) {
    try {
      const details = await getAdminCrewFn({ data: crew.slug });
      if (details?.crew.id === crew.id) show({ type, ...details });
      else toast.error(`${crew.name} no longer exists. Refresh the page.`);
    } catch {
      toast.error(`Could not load ${crew.name}. Please try again.`);
    }
  }

  const dialogs: CrewDialogs = {
    create: () => show({ type: "create" }),
    copy: (crew) => show({ type: "copy", crew }),
    edit: (crew) => void showDetails("edit", crew),
    register: (crew) => void showDetails("register", crew),
    unregister: (crew) => show({ type: "unregister", crew }),
    remove: (crew) => show({ type: "delete", crew }),
  };

  function renderDialog({ key, dialog }: typeof current) {
    if (!dialog) return null;

    if (dialog.type === "create") {
      return (
        <CrewEditorDialog
          key={key}
          managers={managers}
          action={async ({ manager, ...values }) => {
            if (!manager) return { ok: false, status: 400, message: "Choose a crew manager." };
            const result = await createAdminCrewFn({ data: { ...values, manager } });
            if (!result.ok) return result;
            const registered = values.categories.length > 0;
            if (!registered) toast.success(`${values.name} added as a draft.`);
            await onSaved(result.data.slug);
            if (registered) show({ type: "registered" });
            return result;
          }}
        />
      );
    }

    if (dialog.type === "registered") return <RegistrationCompleteDialog key={key} />;

    const { crew } = dialog;
    if (dialog.type === "copy") {
      return (
        <CopyCrewDialog
          key={key}
          source={crew}
          managers={managers}
          action={async (data) => {
            const result = await copyAdminCrewFn({ data: { ...data, id: crew.id } });
            if (!result.ok) return result;
            toast.success(`Copied as ${data.name}.`);
            await navigate({ to: "/admin/crews/$slug", params: { slug: result.data.slug } });
            return result;
          }}
        />
      );
    }
    if (dialog.type === "edit") {
      return (
        <CrewEditorDialog
          key={key}
          crew={dialog.crew}
          members={dialog.members}
          managers={managers}
          action={async (data) => {
            const { id, revision } = dialog.crew;
            const result = await saveAdminCrewFn({ data: { ...data, id, revision } });
            if (!result.ok) return result;
            const registered = data.categories.length > 0 && dialog.crew.categories.length === 0;
            if (!registered) toast.success(`${data.name} saved.`);
            await onSaved(result.data.slug);
            if (registered) show({ type: "registered" });
            return result;
          }}
        />
      );
    }
    if (dialog.type === "register") {
      const { members } = dialog;
      return (
        <FinalizeCrewDialog
          key={key}
          defaultOpen
          memberCount={members.length}
          u16Eligible={members.length > 0 && members.every((member) => member.under16)}
          action={async (categories) => {
            const result = await registerAdminCrewFn({ data: { id: crew.id, categories } });
            if (!result.ok) return result;
            await onSaved(crew.slug);
            show({ type: "registered" });
            return result;
          }}
        />
      );
    }
    if (dialog.type === "unregister") {
      return (
        <ReopenCrewDialog
          key={key}
          defaultOpen
          description={`${crew.name} will give up its entries in all registered categories and move to Crews in Draft. Its details and lineup are kept, so it can register again.`}
          action={async () => {
            const result = await unregisterAdminCrewFn({ data: { id: crew.id } });
            if (!result.ok) return result;
            toast.success(`${crew.name} moved to Crews in Draft.`);
            await onSaved(crew.slug);
            return result;
          }}
        />
      );
    }
    return (
      <DeleteCrewDialog
        key={key}
        defaultOpen
        name={crew.name}
        action={async () => {
          const result = await deleteAdminCrewFn({ data: { id: crew.id } });
          if (!result.ok) return result;
          toast.success(`${crew.name} deleted.`);
          await onDeleted();
          return result;
        }}
      />
    );
  }

  return { dialogs, dialog: renderDialog(current) };
}
