import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "@tanstack/react-router";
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
import type { CrewCategory } from "@/src/features/crew/crew-categories";
import {
  crewCategories,
  crewCategoryLabels,
  maxCrewCategories,
  u16CrewEligibilityMessage,
} from "@/src/features/crew/crew-categories";
import { CrewCheckboxCard } from "@/src/features/crew/crew-fields";
import { crewSizeRequirement, isCrewSizeEligible } from "@/src/features/crew/crew-limits";
import { CrewSizePopover } from "@/src/features/crew/manage-crews/crew-size-popover";
import { finalizeCrewFn } from "@/src/features/crew/manage-crews/finalize-crew.fn";

const registerLabel = "Register to battle";

export function FinalizeCrewDialog({
  slug,
  memberCount,
  u16Eligible,
  onRegistered,
}: {
  slug: string;
  memberCount: number;
  u16Eligible: boolean;
  onRegistered: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<CrewCategory[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const selected = selection.filter(isEligible);
  const sizeEligible = isCrewSizeEligible(memberCount);

  function isEligible(category: CrewCategory) {
    return u16Eligible || !category.startsWith("u16_");
  }

  async function finalize() {
    if (submitting || !sizeEligible || selected.length === 0) return;
    setError("");
    setSubmitting(true);
    try {
      const result = await finalizeCrewFn({ data: { slug, categories: selected } });
      if (!result.ok) {
        setError(
          result.status === 401
            ? "Your session expired. Sign in again to finalize your crew."
            : result.message || "Could not finalize your crew. Please try again.",
        );
        if (result.status === 409) await router.invalidate({ sync: true });
        return;
      }
      setOpen(false);
      await router.invalidate({ sync: true });
      onRegistered();
    } catch {
      setError("Could not finalize your crew. Please try again.");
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
      {sizeEligible ? (
        <Dialog.Trigger
          disabled={submitting}
          render={<Button variant="outline" className="w-full" />}
        >
          {registerLabel}
        </Dialog.Trigger>
      ) : (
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
            <DialogTitle>Register</DialogTitle>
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
          <div className="grid gap-2">
            {crewCategories.map((category) => {
              const checked = selected.includes(category);
              return (
                <CrewCheckboxCard
                  key={category}
                  checked={checked}
                  disabled={
                    submitting ||
                    !isEligible(category) ||
                    (!checked && selected.length === maxCrewCategories)
                  }
                  onCheckedChange={(nextChecked) => {
                    setSelection(
                      nextChecked
                        ? [...selected, category]
                        : selected.filter((choice) => choice !== category),
                    );
                    setError("");
                  }}
                >
                  {crewCategoryLabels[category]}
                </CrewCheckboxCard>
              );
            })}
          </div>
          {!u16Eligible && <p className="text-sm text-slate-600">{u16CrewEligibilityMessage}</p>}
          <FormError message={error || (!sizeEligible ? crewSizeRequirement : undefined)} />
          <DialogFooter>
            <DialogCancel disabled={submitting} />
            <Button
              type="submit"
              disabled={submitting || !sizeEligible || selected.length === 0}
              aria-busy={submitting}
            >
              <Send size="1em" aria-hidden="true" />
              {submitting ? "Submitting…" : "Submit registration"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
