import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogContent, DialogFooter, DialogTitle } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import { Field } from "@/src/features/crew/crew-fields";
import { createCrewInput } from "@/src/features/crew/crew-validation";
import { createCrewFn } from "@/src/features/crew/manage-crews/create-crew.fn";
import { useManagerAction } from "@/src/features/crew/manage-crews/use-manager-action";
import { trackCrew } from "@/src/lib/analytics";
import { crewEvents } from "@/src/lib/analytics-constants";

const errorMessage = "Could not add the crew. Please try again.";

export function CreateCrewDialog({ disabled }: { disabled: boolean }) {
  const runAction = useManagerAction();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: createCrewInput },
    onSubmit: async ({ value }) => {
      setError("");
      try {
        const result = await runAction(createCrewFn({ data: value }), "add a crew");
        if (result.ok) {
          trackCrew(crewEvents.draftCreated);
          setOpen(false);
        } else setError(result.message || errorMessage);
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
      <Dialog.Trigger
        disabled={disabled}
        render={<Button variant="ghost" size="sm" className="-my-1" />}
      >
        <Plus size="1em" aria-hidden="true" />
        Add crew
      </Dialog.Trigger>
      <DialogContent initialFocus={() => formRef.current?.querySelector("input") ?? false}>
        <DialogTitle>Add crew</DialogTitle>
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
                <FormError message={error} />
                <DialogFooter className="flex-nowrap">
                  <DialogCancel disabled={isSubmitting} />
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Adding crew…" : "Add crew"}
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
