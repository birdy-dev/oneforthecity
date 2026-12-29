import { Menu } from "@base-ui/react/menu";
import { Copy, EllipsisVertical, Pencil, Send, Undo2 } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { isRegistered, type AdminCrew } from "@/src/routes/admin/crews/-components/admin-crew";
import type { CrewDialogs } from "@/src/routes/admin/crews/-components/use-crew-dialogs";

const menuItemStyles =
  "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2.5 text-sm outline-none data-highlighted:bg-ui-muted";

export function CrewActionsMenu({
  crew,
  dialogs,
  showRegistration = false,
}: {
  crew: Pick<AdminCrew, "id" | "slug" | "name" | "managerId" | "status" | "categories">;
  dialogs: CrewDialogs;
  showRegistration?: boolean;
}) {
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
          <Menu.Popup className="min-w-52 rounded-md border border-slate-200 bg-ui-background p-1 text-ui-foreground shadow-md outline-none">
            <Menu.Item className={menuItemStyles} onClick={() => dialogs.edit(crew)}>
              <Pencil size={14} aria-hidden="true" />
              Edit crew
            </Menu.Item>
            <Menu.Item className={menuItemStyles} onClick={() => dialogs.copy(crew)}>
              <Copy size={14} aria-hidden="true" />
              Duplicate crew
            </Menu.Item>
            {showRegistration &&
              (isRegistered(crew) ? (
                <Menu.Item className={menuItemStyles} onClick={() => dialogs.unregister(crew)}>
                  <Undo2 size={14} aria-hidden="true" />
                  Withdraw registration
                </Menu.Item>
              ) : (
                <Menu.Item className={menuItemStyles} onClick={() => dialogs.register(crew)}>
                  <Send size={14} aria-hidden="true" />
                  Register crew
                </Menu.Item>
              ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
