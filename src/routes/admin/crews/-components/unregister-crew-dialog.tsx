import { Dialog } from "@base-ui/react/dialog";
import { Undo2 } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/src/components/ui/dialog";

export function UnregisterCrewDialog({
  crewName,
  open,
  onOpenChange,
  onUnregister,
}: {
  crewName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUnregister: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="space-y-1">
          <DialogTitle>Unregister crew?</DialogTitle>
          <DialogDescription className="wrap-break-word">
            {crewName} will move to Crews in Draft. Its details and lineup are kept, so you can
            submit it again later.
          </DialogDescription>
        </div>
        <DialogFooter>
          <DialogCancel />
          <Button
            className="bg-red-700 hover:bg-red-800 focus-visible:ring-red-300"
            onClick={() => {
              onUnregister();
              onOpenChange(false);
            }}
          >
            <Undo2 size="1em" aria-hidden="true" />
            Unregister
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog.Root>
  );
}
