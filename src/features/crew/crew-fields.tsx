import { type ComponentPropsWithoutRef, useId } from "react";

import { Label } from "@/src/components/ui/label";
import { TextInput } from "@/src/components/ui/text-input";
import { Textarea } from "@/src/components/ui/textarea";

type TextField = {
  name: string;
  state: { value: string; meta: { isTouched: boolean; errors: readonly unknown[] } };
  handleBlur: () => void;
  handleChange: (value: string) => void;
};

function fieldError(field: TextField) {
  if (!field.state.meta.isTouched) return;
  const [error] = field.state.meta.errors;
  if (typeof error === "string") return error;
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
}

type FieldProps = Omit<
  ComponentPropsWithoutRef<"input">,
  "name" | "value" | "onBlur" | "onChange"
> & {
  field: TextField;
  label: string;
};

export function Field({
  "aria-describedby": describedBy,
  field,
  id,
  label,
  required = true,
  ...props
}: FieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${generatedId}-error`;
  const error = fieldError(field);
  return (
    <div className="space-y-1">
      <Label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-ui-destructive">
            *
          </span>
        )}
      </Label>
      <TextInput
        {...props}
        id={inputId}
        name={field.name}
        required={required}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={[describedBy, error && errorId].filter(Boolean).join(" ") || undefined}
      />
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function CrewBioField({ field }: { field: TextField }) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const error = fieldError(field);
  return (
    <div className="space-y-1">
      <Label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
        Crew bio
      </Label>
      <Textarea
        id={inputId}
        name={field.name}
        maxLength={500}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
