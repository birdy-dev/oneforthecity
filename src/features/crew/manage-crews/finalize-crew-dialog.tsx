import { Dialog } from "@base-ui/react/dialog";
import { useHydrated } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useState } from "react";

import { badgeStyles } from "@/src/components/ui/badge";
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
import type { CrewCategory } from "@/src/features/crew/crew-categories";
import { maxCrewCategories } from "@/src/features/crew/crew-categories";
import { CrewCategoryChoices, isCategoryEligible } from "@/src/features/crew/crew-category-choices";
import { crewSizeRequirement, isCrewSizeEligible } from "@/src/features/crew/crew-limits";
import { CrewSizePopover } from "@/src/features/crew/manage-crews/crew-size-popover";

const registerLabel = "Register crew";
const registerError = "Could not register the crew. Please try again.";

export function FinalizeCrewDialog({
  memberCount,
  u16Eligible,
  action,
  defaultOpen = false,
}: {
  memberCount: number;
  u16Eligible: boolean;
  action: (categories: CrewCategory[]) => Promise<CrewActionResult>;
  defaultOpen?: boolean;
}) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(defaultOpen);
  const [selection, setSelection] = useState<CrewCategory[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const selected = selection.filter((category) => isCategoryEligible(category, u16Eligible));
  const sizeEligible = isCrewSizeEligible(memberCount);

  async function finalize() {
    if (submitting || !sizeEligible || selected.length === 0) return;
    setError("");
    setSubmitting(true);
    try {
      const result = await action(selected);
      if (result.ok) setOpen(false);
      else setError(result.message || registerError);
    } catch {
      setError(registerError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (submitting || (nextOpen && !sizeEligible)) {
          event.cancel();
          return;
        }
        if (nextOpen) {
          setSelection([]);
          setError("");
        }
        setOpen(nextOpen);
      }}
    >
      {!defaultOpen && sizeEligible && (
        <Dialog.Trigger
          disabled={!hydrated || submitting}
          render={<Button variant="outline" className="w-full" />}
        >
          {registerLabel}
        </Dialog.Trigger>
      )}
      {!defaultOpen && !sizeEligible && (
        <CrewSizePopover
          trigger={
            <Button
              variant="outline"
              className="w-full cursor-help opacity-50 hover:bg-ui-background"
              aria-label={`${registerLabel} - registration requirements`}
            >
              {registerLabel}
            </Button>
          }
        />
      )}
      <DialogContent>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle>{registerLabel}</DialogTitle>
            <output
              className={badgeStyles("muted", "bg-ui-muted px-2.5 py-1 text-inherit tabular-nums")}
            >
              <span className="sr-only">Categories selected </span>
              {selected.length}/{maxCrewCategories}
            </output>
          </div>
          <DialogDescription>Select up to {maxCrewCategories} battle categories.</DialogDescription>
        </div>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void finalize();
          }}
        >
          <CrewCategoryChoices
            selected={selected}
            u16Eligible={u16Eligible}
            disabled={submitting}
            onChange={(categories) => {
              setSelection(categories);
              setError("");
            }}
          />
          <FormError message={error || (!sizeEligible ? crewSizeRequirement : undefined)} />
          <DialogFooter>
            <DialogCancel disabled={submitting} />
            <Button
              type="submit"
              disabled={submitting || !sizeEligible || selected.length === 0}
              aria-busy={submitting}
            >
              <Send size="1em" aria-hidden="true" />
              {submitting ? "Registering…" : registerLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
