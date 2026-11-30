import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import type { ReactElement } from "react";
import { useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import { CrewCheckboxCard, Field } from "@/src/features/crew/crew-fields";
import { crewMemberFormInput } from "@/src/features/crew/crew-validation";
import { addCrewMemberFn } from "@/src/features/crew/manage-crews/add-crew-member.fn";
import { deleteCrewMemberFn } from "@/src/features/crew/manage-crews/delete-crew-member.fn";
import { updateCrewMemberFn } from "@/src/features/crew/manage-crews/update-crew-member.fn";
import type { crewMember } from "@/src/lib/db/schema";

export type CrewMember = Omit<typeof crewMember.$inferSelect, "crewId">;

export function CrewMemberDialog({
  slug,
  member,
  trigger,
}: {
  slug: string;
  member?: CrewMember;
  trigger: ReactElement;
}) {
  const router = useRouter();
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
  const action = member ? "save" : "add";
  const submitLabel = member ? "Save" : "Add member";
  const submittingLabel = member ? "Saving…" : "Adding member…";

  async function closeAndRefresh() {
    setOpen(false);
    await router.invalidate({ sync: true });
  }

  const form = useForm({
    defaultValues,
    validators: { onSubmit: crewMemberFormInput },
    onSubmit: async ({ value }) => {
      try {
        const result = member
          ? await updateCrewMemberFn({ data: { ...value, slug, id: member.id } })
          : await addCrewMemberFn({ data: { ...value, slug } });
        if (!result.ok) {
          setError(
            result.status === 401
              ? `Your session expired. Sign in again to ${action} the crew member.`
              : result.message || `Could not ${action} the crew member. Please try again.`,
          );
          return;
        }
      } catch {
        setError(`Could not ${action} the crew member. Please try again.`);
        return;
      }
      await closeAndRefresh();
    },
  });

  async function deleteMember() {
    if (!member || form.state.isSubmitting || deleting) return;

    setDeleting(true);
    setError("");
    try {
      const result = await deleteCrewMemberFn({ data: { slug, id: member.id } });
      if (!result.ok) {
        setError(
          result.status === 401
            ? "Your session expired. Sign in again to delete a crew member."
            : result.message || "Could not delete the crew member. Please try again.",
        );
        return;
      }
      await closeAndRefresh();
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
            {(field) => <Field field={field} kind="instagram" label="Instagram" required={false} />}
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
                    variant="ghost"
                    size="icon"
                    className="mr-auto text-red-700 hover:bg-red-50"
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
