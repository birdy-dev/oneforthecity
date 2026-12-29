import { Dialog } from "@base-ui/react/dialog";
import { LockOpen, Trash2 } from "lucide-react";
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

export function ConfirmCrewDialog({
  name,
  intent,
  action,
  disabled,
  defaultOpen = false,
}: {
  name: string;
  intent: "delete" | "unregister";
  action: () => Promise<CrewActionResult>;
  disabled?: boolean;
  defaultOpen?: boolean;
}) {
  const deleting = intent === "delete";
  const failure = deleting
    ? "Could not delete the crew. Please try again."
    : "Could not withdraw the registration. Please try again.";
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await action();
      if (result.ok) setOpen(false);
      else setError(result.message || failure);
    } catch {
      setError(failure);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (pending) {
          event.cancel();
          return;
        }
        if (nextOpen) setError("");
        setOpen(nextOpen);
      }}
    >
      {!defaultOpen &&
        (deleting ? (
          <Dialog.Trigger
            disabled={disabled}
            render={<Button variant="destructiveGhost" className="mr-auto" />}
          >
            <Trash2 size="1em" aria-hidden="true" />
            Delete crew
          </Dialog.Trigger>
        ) : (
          <Dialog.Trigger render={<Button variant="ghost" className="w-full" />}>
            <LockOpen size="1em" aria-hidden="true" />
            Withdraw registration
          </Dialog.Trigger>
        ))}
      <DialogContent initialFocus={cancelRef}>
        <div className="space-y-2">
          <DialogTitle className="wrap-break-word">
            {deleting ? `Delete ${name}?` : "Withdraw registration?"}
          </DialogTitle>
          <DialogDescription className="wrap-break-word">
            {deleting
              ? "This permanently deletes the crew and all of its members. This action cannot be undone."
              : `${name} will give up its entries in all registered categories and return to draft. Its details and lineup are kept, so it can register again.`}
          </DialogDescription>
        </div>
        <FormError message={error} />
        <DialogFooter>
          <DialogCancel ref={cancelRef} disabled={pending} />
          <Button
            variant={deleting ? "destructive" : "primary"}
            disabled={pending}
            aria-busy={pending}
            onClick={() => void confirm()}
          >
            {!deleting && <LockOpen size="1em" aria-hidden="true" />}
            {deleting
              ? pending
                ? "Deleting…"
                : "Permanently delete crew"
              : pending
                ? "Withdrawing…"
                : "Withdraw registration"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog.Root>
  );
}
