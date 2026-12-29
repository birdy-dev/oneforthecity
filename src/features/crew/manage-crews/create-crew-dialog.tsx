import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import type { ReactElement, ReactNode } from "react";
import { useRef, useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import type { CrewActionResult } from "@/src/features/crew/crew-action";
import { Field } from "@/src/features/crew/crew-fields";
import { createCrewInput } from "@/src/features/crew/crew-validation";

export function CreateCrewDialog({
  title = "Add a crew",
  submitLabel = "Add crew",
  submittingLabel = "Adding crew…",
  errorMessage = "Could not add the crew. Please try again.",
  defaultName = "",
  action,
  trigger,
  disabled,
  defaultOpen = false,
  children,
}: {
  title?: string;
  submitLabel?: string;
  submittingLabel?: string;
  errorMessage?: string;
  defaultName?: string;
  action: (values: { name: string }) => Promise<CrewActionResult>;
  trigger?: ReactElement;
  disabled?: boolean;
  defaultOpen?: boolean;
  /** Fields shown after the crew name. */
  children?: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues: { name: defaultName },
    validators: { onSubmit: createCrewInput },
    onSubmit: async ({ value }) => {
      setError("");
      try {
        const result = await action(value);
        if (result.ok) setOpen(false);
        else setError(result.message || errorMessage);
      } catch {
        setError(errorMessage);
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
      {trigger && <Dialog.Trigger disabled={disabled} render={trigger} />}
      <DialogContent initialFocus={() => formRef.current?.querySelector("input") ?? false}>
        <DialogTitle>{title}</DialogTitle>
        <form
          noValidate
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            void form.handleSubmit();
          }}
        >
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <fieldset className="min-w-0 space-y-5" disabled={isSubmitting}>
                <form.Field name="name">
                  {(field) => <Field field={field} label="Crew name" maxLength={100} />}
                </form.Field>
                {children}
                <FormError message={error} />
                <DialogFooter className="flex-nowrap">
                  <DialogCancel disabled={isSubmitting} />
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? submittingLabel : submitLabel}
                  </Button>
                </DialogFooter>
              </fieldset>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
