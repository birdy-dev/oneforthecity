import { Menu } from "@base-ui/react/menu";
import { cn } from "cn";
import { Copy, EllipsisVertical, Pencil, Send, Trash2, Undo2 } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import type { AdminCrew } from "@/src/routes/admin/crews/-components/admin-crew";
import type { CrewDialogs } from "@/src/routes/admin/crews/-components/use-crew-dialogs";

const menuItemStyles =
  "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-sm outline-none data-highlighted:bg-ui-muted";

export function CrewActionsMenu({
  crew,
  dialogs,
}: {
  crew: Pick<AdminCrew, "id" | "slug" | "name" | "managerId" | "status">;
  dialogs: CrewDialogs;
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
          <Menu.Popup className="min-w-36 rounded-md border border-slate-200 bg-ui-background p-1 text-ui-foreground shadow-md outline-none">
            <Menu.Item className={menuItemStyles} onClick={() => dialogs.edit(crew)}>
              <Pencil size={14} aria-hidden="true" />
              Edit
            </Menu.Item>
            <Menu.Item className={menuItemStyles} onClick={() => dialogs.copy(crew)}>
              <Copy size={14} aria-hidden="true" />
              Copy
            </Menu.Item>
            {crew.status === "draft" ? (
              <Menu.Item className={menuItemStyles} onClick={() => dialogs.register(crew)}>
                <Send size={14} aria-hidden="true" />
                Register
              </Menu.Item>
            ) : (
              <Menu.Item
                className={cn(menuItemStyles, "text-red-700")}
                onClick={() => dialogs.unregister(crew)}
              >
                <Undo2 size={14} aria-hidden="true" />
                Unregister
              </Menu.Item>
            )}
            <Menu.Item
              className={cn(menuItemStyles, "text-red-700")}
              onClick={() => dialogs.remove(crew)}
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
