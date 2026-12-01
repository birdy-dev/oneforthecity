import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "@tanstack/react-router";
import { useRef, useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import { Field } from "@/src/features/crew/crew-fields";
import { managerNameInput } from "@/src/features/crew/crew-validation";
import { authClient } from "@/src/lib/auth/auth-client";

const saveError = "Could not save your name. Please try again.";

export function EditManagerNameDialog({ name, disabled }: { name: string; disabled: boolean }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues: { name },
    onSubmit: async ({ value }) => {
      try {
        const { error } = await authClient.updateUser({ name: value.name.trim() });
        if (error) {
          setError(
            error.status === 401
              ? "Your session expired. Sign in again to edit your name."
              : saveError,
          );
          return;
        }
        await router.invalidate({ sync: true });
        setOpen(false);
      } catch {
        setError(saveError);
      }
    },
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (form.state.isSubmitting) {
          event.cancel();
          return;
        }
        if (nextOpen) {
          form.reset({ name });
          setError("");
        }
        setOpen(nextOpen);
      }}
    >
      <Dialog.Trigger disabled={disabled} render={<Button variant="ghost" size="sm" />}>
        Edit
      </Dialog.Trigger>
      <DialogContent initialFocus={() => formRef.current?.querySelector("input") ?? false}>
        <DialogTitle>Edit manager name</DialogTitle>
        <form
          className="space-y-5"
          noValidate
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            void form.handleSubmit();
          }}
        >
          <form.Field name="name" validators={{ onSubmit: managerNameInput }}>
            {(field) => (
              <Field field={field} label="Manager name" autoComplete="name" maxLength={100} />
            )}
          </form.Field>
          <FormError message={error} />
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <DialogFooter className="flex-nowrap">
                <DialogCancel disabled={isSubmitting} />
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving…" : "Save"}
                </Button>
              </DialogFooter>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
