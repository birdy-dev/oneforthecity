import { Dialog } from "@base-ui/react/dialog";
import { Trash2 } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/src/components/ui/dialog";

export function DeleteCrewDialog({
  crewName,
  open,
  onOpenChange,
  onDelete,
}: {
  crewName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="space-y-1">
          <DialogTitle>Delete crew?</DialogTitle>
          <DialogDescription className="wrap-break-word">
            {crewName} and its lineup will be removed from the crew list.
          </DialogDescription>
        </div>
        <DialogFooter>
          <DialogCancel />
          <Button
            className="bg-red-700 hover:bg-red-800 focus-visible:ring-red-300"
            onClick={() => {
              onDelete();
              onOpenChange(false);
            }}
          >
            <Trash2 size="1em" aria-hidden="true" />
            Delete crew
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog.Root>
  );
}
