import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { Trash2 } from "lucide-react";
import type { ReactElement } from "react";
import { useState } from "react";
import type { z } from "zod";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { CrewCheckboxCard, Field } from "@/src/features/crew/crew-fields";
import { crewMemberFormInput } from "@/src/features/crew/crew-validation";
import type { crewMember } from "@/src/lib/db/schema";

export type CrewMember = Omit<typeof crewMember.$inferSelect, "crewId">;

export type CrewMemberActions = {
  /** Adds a member when `id` is missing. */
  save: (values: z.input<typeof crewMemberFormInput>, id?: string) => Promise<CrewActionResult>;
  remove: (id: string) => Promise<CrewActionResult>;
};

export function CrewMemberDialog({
  actions,
  member,
  trigger,
}: {
  actions: CrewMemberActions;
  member?: CrewMember;
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const defaultValues = {
    firstName: member?.firstName ?? "",
    lastName: member?.lastName ?? "",
    alias: member?.alias ?? "",
    instagram: member?.instagram ?? "",
    under16: member?.under16 ?? false,
  };
  const saveError = `Could not ${member ? "save" : "add"} the crew member. Please try again.`;
  const submitLabel = member ? "Save" : "Add member";
  const submittingLabel = member ? "Saving…" : "Adding member…";

  const form = useForm({
    defaultValues,
    validators: { onSubmit: crewMemberFormInput },
    onSubmit: async ({ value }) => {
      try {
        const result = await actions.save(value, member?.id);
        if (result.ok) setOpen(false);
        else setError(result.message || saveError);
      } catch {
        setError(saveError);
      }
    },
  });

  async function deleteMember() {
    if (!member || form.state.isSubmitting || deleting) return;

    setDeleting(true);
    setError("");
    try {
      const result = await actions.remove(member.id);
      if (result.ok) setOpen(false);
      else setError(result.message || "Could not delete the crew member. Please try again.");
    } catch {
      setError("Could not delete the crew member. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (form.state.isSubmitting || deleting) {
          event.cancel();
          return;
        }
        if (nextOpen) {
          form.reset(defaultValues);
          setError("");
        }
        setOpen(nextOpen);
      }}
    >
      <Dialog.Trigger render={trigger} />
      <DialogContent>
        <DialogTitle>{member ? "Edit crew member" : "Add crew member"}</DialogTitle>
        <form
          className="space-y-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (deleting) return;
            setError("");
            void form.handleSubmit();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <form.Field name="firstName">
              {(field) => (
                <Field field={field} label="First name" autoComplete="given-name" maxLength={100} />
              )}
            </form.Field>
            <form.Field name="lastName">
              {(field) => (
                <Field field={field} label="Last name" autoComplete="family-name" maxLength={100} />
              )}
            </form.Field>
          </div>
          <form.Field name="alias">
            {(field) => (
              <Field
                field={field}
                label="Dancer alias / Stage name"
                maxLength={100}
                required={false}
              />
            )}
          </form.Field>
          <form.Field name="instagram">
            {(field) => (
              <Field
                field={field}
                kind="instagram"
                label="Crew Member's Instagram"
                required={false}
              />
            )}
          </form.Field>
          <form.Field name="under16">
            {(field) => (
              <CrewCheckboxCard
                name={field.name}
                checked={field.state.value}
                onBlur={field.handleBlur}
                onCheckedChange={field.handleChange}
              >
                Under 16 as of June 25, 2027
              </CrewCheckboxCard>
            )}
          </form.Field>
          <FormError message={error} />
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <DialogFooter>
                {member && (
                  <Button
                    variant="destructiveGhost"
                    size="icon"
                    className="mr-auto"
                    aria-label="Delete member"
                    aria-busy={deleting}
                    disabled={isSubmitting || deleting}
                    onClick={() => void deleteMember()}
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </Button>
                )}
                <DialogCancel disabled={isSubmitting || deleting} />
                <Button type="submit" disabled={isSubmitting || deleting} aria-busy={isSubmitting}>
                  {isSubmitting ? submittingLabel : submitLabel}
                </Button>
              </DialogFooter>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
