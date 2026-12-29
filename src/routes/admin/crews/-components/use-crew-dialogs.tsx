import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { copyAdminCrewFn } from "@/src/features/crew/admin-crews/copy-admin-crew.fn";
import { createAdminCrewFn } from "@/src/features/crew/admin-crews/create-admin-crew.fn";
import { deleteAdminCrewFn } from "@/src/features/crew/admin-crews/delete-admin-crew.fn";
import { getAdminCrewFn } from "@/src/features/crew/admin-crews/get-admin-crew.fn";
import { registerAdminCrewFn } from "@/src/features/crew/admin-crews/register-admin-crew.fn";
import { saveAdminCrewFn } from "@/src/features/crew/admin-crews/save-admin-crew.fn";
import { unregisterAdminCrewFn } from "@/src/features/crew/admin-crews/unregister-admin-crew.fn";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { ConfirmCrewDialog } from "@/src/features/crew/manage-crews/confirm-crew-dialog";
import { FinalizeCrewDialog } from "@/src/features/crew/manage-crews/finalize-crew-dialog";
import type {
  AdminCrew,
  AdminCrewDetails,
  CrewManager,
} from "@/src/routes/admin/crews/-components/admin-crew";
import { CopyCrewDialog } from "@/src/routes/admin/crews/-components/copy-crew-dialog";
import { CrewEditorDialog } from "@/src/routes/admin/crews/-components/crew-editor-dialog";

type CrewSummary = Pick<AdminCrew, "id" | "slug" | "name" | "managerId">;

type CrewDialog =
  | { type: "create" }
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

async function complete<T>(
  request: Promise<{ ok: true; data: T } | Extract<CrewActionResult, { ok: false }>>,
  message: string,
  refresh: (data: T) => Promise<void>,
) {
  const result = await request;
  if (!result.ok) return result;
  toast.success(message);
  try {
    await refresh(result.data);
  } catch {
    // The write already committed. Retrying it could create a duplicate.
    toast.error("Changes saved. Reload the page to see them.");
  }
  return result;
}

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
  const [current, setCurrent] = useState<{ key: number; dialog: CrewDialog }>();

  const pending = useRef(0);

  function show(dialog: CrewDialog) {
    pending.current++;
    setCurrent({ key: pending.current, dialog });
  }

  // Edits start from the saved crew, not from what the page loaded earlier.
  async function showDetails(type: "edit" | "register", crew: CrewSummary) {
    const request = ++pending.current;
    try {
      const details = await getAdminCrewFn({ data: crew.slug });
      if (request !== pending.current) return;
      if (details?.crew.id === crew.id) show({ type, ...details });
      else toast.error(`${crew.name} no longer exists. Refresh the page.`);
    } catch {
      if (request === pending.current)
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

  function renderDialog() {
    if (!current) return null;
    const { key, dialog } = current;

    if (dialog.type === "create" || dialog.type === "edit") {
      const details = dialog.type === "edit" ? dialog : undefined;
      const crew = details?.crew;
      return (
        <CrewEditorDialog
          key={key}
          crew={crew}
          members={details?.members}
          managers={managers}
          action={async (data) => {
            const registered = data.categories.length > 0 && !crew?.categories.length;
            const message = registered ? "registered" : crew ? "saved" : "added as a draft";
            const request = crew
              ? saveAdminCrewFn({ data: { ...data, id: crew.id } })
              : data.manager && createAdminCrewFn({ data: { ...data, manager: data.manager } });
            if (!request) return { ok: false, status: 400, message: "Choose a crew manager." };
            return complete(request, `${data.name} ${message}.`, ({ slug }) => onSaved(slug));
          }}
        />
      );
    }

    const { crew } = dialog;
    const { id, name, slug } = crew;
    if (dialog.type === "copy") {
      return (
        <CopyCrewDialog
          key={key}
          source={crew}
          managers={managers}
          action={(data) =>
            complete(
              copyAdminCrewFn({ data: { ...data, id } }),
              `Duplicated as ${data.name}.`,
              ({ slug }) => navigate({ to: "/admin/crews/$slug", params: { slug } }),
            )
          }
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
          action={(categories) =>
            complete(registerAdminCrewFn({ data: { id, categories } }), `${name} registered.`, () =>
              onSaved(slug),
            )
          }
        />
      );
    }
    return (
      <ConfirmCrewDialog
        key={key}
        defaultOpen
        name={name}
        intent={dialog.type}
        action={() =>
          dialog.type === "delete"
            ? complete(deleteAdminCrewFn({ data: { id } }), `${name} deleted.`, onDeleted)
            : complete(unregisterAdminCrewFn({ data: { id } }), `${name} returned to draft.`, () =>
                onSaved(slug),
              )
        }
      />
    );
  }

  return { dialogs, dialog: renderDialog() };
}
