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
  const { title, description, label, busyLabel, failure } = deleting
    ? {
        title: `Delete ${name}?`,
        description:
          "This permanently deletes the crew and its entire lineup. You cannot undo this action.",
        label: "Permanently delete crew",
        busyLabel: "Deleting…",
        failure: "Could not delete the crew. Please try again.",
      }
    : {
        title: "Withdraw registration?",
        description: `${name} will leave all battle categories and return to draft. You can register again with the same lineup.`,
        label: "Withdraw registration",
        busyLabel: "Withdrawing…",
        failure: "Could not withdraw the registration. Please try again.",
      };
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
          <DialogTitle className="wrap-break-word">{title}</DialogTitle>
          <DialogDescription className="wrap-break-word">{description}</DialogDescription>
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
            {pending ? busyLabel : label}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog.Root>
  );
}
