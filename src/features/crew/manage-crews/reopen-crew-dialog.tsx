import { Dialog } from "@base-ui/react/dialog";
import { LockOpen } from "lucide-react";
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

const withdrawError = "Could not withdraw the registration. Please try again.";

export function ReopenCrewDialog({
  description,
  action,
  defaultOpen = false,
}: {
  description: string;
  action: () => Promise<CrewActionResult>;
  /** Opens right away and shows no trigger, for dialogs opened from a menu. */
  defaultOpen?: boolean;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [reopening, setReopening] = useState(false);
  const [error, setError] = useState("");

  async function reopen() {
    if (reopening) return;
    setReopening(true);
    setError("");
    try {
      const result = await action();
      if (result.ok) setOpen(false);
      else setError(result.message || withdrawError);
    } catch {
      setError(withdrawError);
    } finally {
      setReopening(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (reopening) {
          event.cancel();
          return;
        }
        if (nextOpen) setError("");
        setOpen(nextOpen);
      }}
    >
      {!defaultOpen && (
        <Dialog.Trigger render={<Button variant="ghost" className="w-full" />}>
          <LockOpen size="1em" aria-hidden="true" />
          Withdraw registration
        </Dialog.Trigger>
      )}
      <DialogContent initialFocus={cancelRef}>
        <div className="space-y-2">
          <DialogTitle>Withdraw registration?</DialogTitle>
          <DialogDescription className="wrap-break-word">{description}</DialogDescription>
        </div>
        <FormError message={error} />
        <DialogFooter>
          <DialogCancel ref={cancelRef} disabled={reopening} />
          <Button disabled={reopening} aria-busy={reopening} onClick={() => void reopen()}>
            <LockOpen size="1em" aria-hidden="true" />
            {reopening ? "Withdrawing…" : "Withdraw registration"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog.Root>
  );
}
