import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "@tanstack/react-router";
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
import { reopenCrewFn } from "@/src/features/crew/manage-crews/reopen-crew.fn";

export function ReopenCrewDialog({ slug }: { slug: string }) {
  const router = useRouter();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [error, setError] = useState("");

  async function reopen() {
    if (reopening) return;
    setReopening(true);
    setError("");
    try {
      const result = await reopenCrewFn({ data: { slug } });
      if (!result.ok) {
        setError(
          result.status === 401
            ? "Your session expired. Sign in again to withdraw your registration."
            : result.message || "Could not withdraw your registration. Please try again.",
        );
        return;
      }
      await router.invalidate({ sync: true });
      setOpen(false);
    } catch {
      setError("Could not withdraw your registration. Please try again.");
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
      <Dialog.Trigger render={<Button variant="ghost" className="w-full" />}>
        <LockOpen size="1em" aria-hidden="true" />
        Withdraw registration
      </Dialog.Trigger>
      <DialogContent initialFocus={cancelRef}>
        <div className="space-y-2">
          <DialogTitle>Withdraw registration?</DialogTitle>
          <DialogDescription>
            Your crew will give up its entries in all registered categories. To compete, edit your
            lineup as needed, choose your categories, and submit your registration again.
          </DialogDescription>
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
