import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { useRouter } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import { Field } from "@/src/features/crew/crew-fields";
import { createCrewInput } from "@/src/features/crew/crew-validation";
import { createCrewFn } from "@/src/features/crew/manage-crews/create-crew.fn";

export function CreateCrewDialog({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: createCrewInput },
    onSubmit: async ({ value }) => {
      setError("");
      try {
        const result = await createCrewFn({ data: value });
        if (!result.ok) {
          setError(
            result.status === 401
              ? "Your session expired. Sign in again to create a crew."
              : result.message || "Could not create your crew. Please try again.",
          );
          return;
        }
        setOpen(false);
        await router.invalidate({ sync: true });
      } catch {
        setError("Could not create your crew. Please try again.");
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
          form.reset();
          setError("");
        }
        setOpen(nextOpen);
      }}
    >
      <Dialog.Trigger
        disabled={disabled}
        render={<Button variant="ghost" size="sm" className="-my-1" />}
      >
        <Plus size="1em" aria-hidden="true" />
        Create a crew
      </Dialog.Trigger>
      <DialogContent initialFocus={() => formRef.current?.querySelector("input") ?? false}>
        <DialogTitle>Create a crew</DialogTitle>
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
          <form.Field name="name">
            {(field) => <Field field={field} label="Crew name" maxLength={100} />}
          </form.Field>
          <FormError message={error} />
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <DialogFooter className="flex-nowrap">
                <DialogCancel disabled={isSubmitting} />
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Creating crew…" : "Create crew"}
                </Button>
              </DialogFooter>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
