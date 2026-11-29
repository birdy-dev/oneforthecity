import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "@tanstack/react-router";
import { Send } from "lucide-react";
import { useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogContent } from "@/src/components/ui/dialog";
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

export function FinalizeCrewDialog({
  slug,
  memberCount,
  u16Eligible,
}: {
  slug: string;
  memberCount: number;
  u16Eligible: boolean;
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
            ? "Your session expired. Log in again to finalize your crew."
            : result.message || "Could not finalize your crew. Please try again.",
        );
        if (result.status === 409) await router.invalidate({ sync: true });
        return;
      }
      setOpen(false);
      await router.invalidate({ sync: true });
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
          Choose categories
        </Dialog.Trigger>
      ) : (
        <CrewSizePopover
          trigger={
            <Button
              variant="outline"
              className="w-full cursor-help opacity-50 hover:bg-ui-background"
              aria-label="Choose categories - registration requirements"
            >
              Choose categories
            </Button>
          }
        />
      )}
      <DialogContent>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="text-lg font-semibold">Choose categories</Dialog.Title>
            <output className="rounded-full bg-ui-muted px-2.5 py-1 text-xs font-medium tabular-nums">
              <span className="sr-only">Categories selected </span>
              {selected.length}/{maxCrewCategories}
            </output>
          </div>
          <Dialog.Description className="text-sm text-slate-600">
            Select up to {maxCrewCategories} competition categories.
          </Dialog.Description>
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
          {(error || !sizeEligible) && (
            <p role="alert" className="text-sm text-red-700">
              {error || crewSizeRequirement}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Dialog.Close render={<Button variant="outline" />} disabled={submitting}>
              Cancel
            </Dialog.Close>
            <Button
              type="submit"
              disabled={submitting || !sizeEligible || selected.length === 0}
              aria-busy={submitting}
            >
              <Send size="1em" aria-hidden="true" />
              {submitting ? "Submitting…" : "Submit registration"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
