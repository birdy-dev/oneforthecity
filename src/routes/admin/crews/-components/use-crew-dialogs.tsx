import { useRef, useState } from "react";
import { toast } from "sonner";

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
import { CrewEditorDialog } from "@/src/routes/admin/crews/-components/crew-editor-dialog";

type CrewSummary = Pick<AdminCrew, "id" | "slug" | "name">;

type CrewDialog =
  | { type: "create" }
  | { type: "unregister" | "delete"; crew: CrewSummary }
  | ({ type: "edit" | "register" } & AdminCrewDetails);

export type CrewDialogs = {
  create: () => void;
  edit: (crew: CrewSummary) => void;
  register: (crew: CrewSummary) => void;
  unregister: (crew: CrewSummary) => void;
  remove: (crew: CrewSummary) => void;
};

async function saveAndRefresh<T>(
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
    toast.error("Changes saved. Reload the page to see them.");
  }
  return result;
}

export function useCrewDialogs({
  managers,
  onSaved,
  onDeleted,
}: {
  managers: CrewManager[];
  onSaved: (slug: string) => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [current, setCurrent] = useState<{ key: number; dialog: CrewDialog }>();

  const latestDialogId = useRef(0);

  function show(dialog: CrewDialog) {
    setCurrent({ key: ++latestDialogId.current, dialog });
  }

  async function openWithLatestCrew(type: "edit" | "register", crew: CrewSummary) {
    const key = ++latestDialogId.current;
    try {
      const details = await getAdminCrewFn({ data: crew.slug });
      if (key !== latestDialogId.current) return;
      if (details?.crew.id === crew.id) setCurrent({ key, dialog: { type, ...details } });
      else toast.error(`${crew.name} no longer exists. Refresh the page.`);
    } catch {
      if (key === latestDialogId.current)
        toast.error(`Could not load ${crew.name}. Please try again.`);
    }
  }

  const dialogs: CrewDialogs = {
    create: () => show({ type: "create" }),
    edit: (crew) => void openWithLatestCrew("edit", crew),
    register: (crew) => void openWithLatestCrew("register", crew),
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
            return saveAndRefresh(request, `${data.name} ${message}.`, ({ slug }) => onSaved(slug));
          }}
        />
      );
    }

    const { crew } = dialog;
    const { id, name, slug } = crew;
    if (dialog.type === "register") {
      const { members } = dialog;
      return (
        <FinalizeCrewDialog
          key={key}
          defaultOpen
          memberCount={members.length}
          u16Eligible={members.length > 0 && members.every((member) => member.under16)}
          action={(categories) =>
            saveAndRefresh(
              registerAdminCrewFn({ data: { id, categories } }),
              `${name} registered.`,
              () => onSaved(slug),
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
            ? saveAndRefresh(deleteAdminCrewFn({ data: { id } }), `${name} deleted.`, onDeleted)
            : saveAndRefresh(
                unregisterAdminCrewFn({ data: { id } }),
                `${name} returned to draft.`,
                () => onSaved(slug),
              )
        }
      />
    );
  }

  return { dialogs, dialog: renderDialog() };
}
