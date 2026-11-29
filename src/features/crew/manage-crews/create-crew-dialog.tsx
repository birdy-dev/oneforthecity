import { Dialog } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/src/components/ui/button";
import { DialogContent } from "@/src/components/ui/dialog";
import { Field } from "@/src/features/crew/crew-fields";
import { createCrewInput } from "@/src/features/crew/crew-validation";
import { createCrewFn } from "@/src/features/crew/manage-crews/create-crew.fn";

export function CreateCrewDialog() {
  const navigate = useNavigate();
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
        await navigate({ to: "/crews/$crewSlug", params: { crewSlug: result.data.slug } });
        setOpen(false);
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
      <Dialog.Trigger render={<Button variant="ghost" />}>
        <Plus size={16} aria-hidden="true" />
        Create a crew
      </Dialog.Trigger>
      <DialogContent initialFocus={() => formRef.current?.querySelector("input") ?? false}>
        <Dialog.Title className="text-lg font-semibold">Create a crew</Dialog.Title>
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
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <div className="flex justify-end gap-2">
                <Dialog.Close render={<Button variant="outline" />} disabled={isSubmitting}>
                  Cancel
                </Dialog.Close>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Creating crew…" : "Create crew"}
                </Button>
              </div>
            )}
          </form.Subscribe>
        </form>
      </DialogContent>
    </Dialog.Root>
  );
}
