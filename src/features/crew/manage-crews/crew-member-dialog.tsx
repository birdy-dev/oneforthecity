import { Checkbox } from "@base-ui/react/checkbox";
import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "@tanstack/react-router";
import { Check, Trash2 } from "lucide-react";
import type { ReactElement } from "react";
import { useId, useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogContent } from "@/src/components/ui/dialog";
import { Label } from "@/src/components/ui/label";
import { Field } from "@/src/features/crew/crew-fields";
import { crewMemberFormInput } from "@/src/features/crew/crew-validation";
import { addCrewMemberFn } from "@/src/features/crew/manage-crews/add-crew-member.fn";
import { deleteCrewMemberFn } from "@/src/features/crew/manage-crews/delete-crew-member.fn";
import { updateCrewMemberFn } from "@/src/features/crew/manage-crews/update-crew-member.fn";
import type { crewMember } from "@/src/lib/db/schema";

export type CrewMember = Omit<typeof crewMember.$inferSelect, "crewSlug">;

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
  const under16Id = useId();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const defaultValues = {
    firstName: member?.firstName ?? "",
    lastName: member?.lastName ?? "",
    stageName: member?.stageName ?? "",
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
              ? `Your session expired. Log in again to ${action} the crew member.`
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
            ? "Your session expired. Log in again to delete a crew member."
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
        <Dialog.Title className="text-lg font-semibold">
          {member ? "Edit crew member" : "Add crew member"}
        </Dialog.Title>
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
          <form.Field name="stageName">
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
              <Label
                htmlFor={under16Id}
                className="flex items-start gap-3 rounded-xl border border-ui-input/50 bg-ui-muted/40 px-3 py-3 text-sm font-medium transition-colors hover:bg-ui-muted has-data-checked:border-ui-input"
              >
                <Checkbox.Root
                  id={under16Id}
                  className="mt-1 grid size-4 shrink-0 cursor-pointer place-items-center rounded-[5px] border border-ui-input bg-ui-background shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ui-ring focus-visible:ring-offset-2 data-checked:border-ui-primary data-checked:bg-ui-primary data-checked:text-ui-primary-foreground"
                  name={field.name}
                  checked={field.state.value}
                  onBlur={field.handleBlur}
                  onCheckedChange={(checked) => field.handleChange(checked)}
                >
                  <Checkbox.Indicator>
                    <Check aria-hidden="true" size={12} strokeWidth={3} />
                  </Checkbox.Indicator>
                </Checkbox.Root>
                Under 16 as of June 25, 2027
              </Label>
            )}
          </form.Field>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <div className="flex flex-wrap justify-end gap-2">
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
                <Dialog.Close
                  render={<Button variant="outline" />}
                  disabled={isSubmitting || deleting}
                >
                  Cancel
                </Dialog.Close>
                <Button type="submit" disabled={isSubmitting || deleting} aria-busy={isSubmitting}>
                  {isSubmitting ? submittingLabel : submitLabel}
                </Button>
              </div>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
