import { Dialog } from "@base-ui/react/dialog";
import type { ReactElement } from "react";
import { useRef, useState } from "react";

import { Button } from "@/src/components/ui/button";
import {
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import type { CrewActionResult } from "@/src/features/crew/crew-action";

export function DeleteCrewDialog({
  name,
  action,
  trigger,
  disabled,
  defaultOpen = false,
}: {
  name: string;
  action: () => Promise<CrewActionResult>;
  trigger?: ReactElement;
  disabled?: boolean;
  defaultOpen?: boolean;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function deleteCrew() {
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      const result = await action();
      if (result.ok) setOpen(false);
      else setError(result.message || "Could not delete the crew. Please try again.");
    } catch {
      setError("Could not delete the crew. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (deleting) {
          event.cancel();
          return;
        }
        if (nextOpen) setError("");
        setOpen(nextOpen);
      }}
    >
      {trigger && <Dialog.Trigger disabled={disabled} render={trigger} />}
      <DialogContent initialFocus={cancelRef}>
        <div className="space-y-2">
          <DialogTitle className="wrap-break-word">Delete {name}?</DialogTitle>
          <DialogDescription>
            This permanently deletes the crew and all of its members. This action cannot be undone.
          </DialogDescription>
        </div>
        <FormError message={error} />
        <DialogFooter>
          <DialogCancel ref={cancelRef} disabled={deleting} />
          <Button
            variant="destructive"
            disabled={deleting}
            aria-busy={deleting}
            onClick={() => void deleteCrew()}
          >
            {deleting ? "Deleting…" : "Permanently delete crew"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog.Root>
  );
}
