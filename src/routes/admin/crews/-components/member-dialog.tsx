import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { Trash2 } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { CrewCheckboxCard, Field } from "@/src/features/crew/crew-fields";
import { crewMemberFormInput } from "@/src/features/crew/crew-validation";
import type { AdminCrewMember } from "@/src/routes/admin/crews/-components/admin-crew";

// The form reads `member` once: give the dialog a new key to load a different member.
export function MemberDialog({
  open,
  onOpenChange,
  member,
  onSave,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member?: AdminCrewMember;
  onSave: (member: AdminCrewMember) => void;
  onDelete: (member: AdminCrewMember) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const form = useForm({
    defaultValues: {
      firstName: member?.firstName ?? "",
      lastName: member?.lastName ?? "",
      alias: member?.alias ?? "",
      instagram: member?.instagram ?? "",
      under16: member?.under16 ?? false,
    },
    validators: { onSubmit: crewMemberFormInput },
    onSubmit: ({ value }) => {
      const { alias, instagram, ...values } = crewMemberFormInput.parse(value);
      onSave({
        ...values,
        id: member?.id ?? crypto.randomUUID(),
        alias: alias || null,
        instagram: instagram || null,
      });
      onOpenChange(false);
    },
  });

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus={() => formRef.current?.querySelector("input") ?? false}>
        <DialogTitle>{member ? "Edit member" : "Add member"}</DialogTitle>
        <form
          className="space-y-4"
          noValidate
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <form.Field name="firstName">
              {(field) => <Field field={field} label="First name" maxLength={100} />}
            </form.Field>
            <form.Field name="lastName">
              {(field) => <Field field={field} label="Last name" maxLength={100} />}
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
          <DialogFooter>
            {member && (
              <Button
                variant="ghost"
                size="icon"
                className="mr-auto text-red-700 hover:bg-red-50"
                aria-label="Delete member"
                onClick={() => {
                  onDelete(member);
                  onOpenChange(false);
                }}
              >
                <Trash2 size={18} aria-hidden="true" />
              </Button>
            )}
            <DialogCancel />
            <Button type="submit">{member ? "Save member" : "Add member"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
