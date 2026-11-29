import { type ComponentPropsWithoutRef, useId } from "react";

const fieldClassName =
  "w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-blue-700";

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

export function Field({ field, label, ...props }: FieldProps) {
  const errorId = useId();
  const error = fieldError(field);
  return (
    <div className="space-y-1">
      <label className="block space-y-1 text-sm font-medium text-slate-800">
        <span>{label}</span>
        <input
          className={fieldClassName}
          required
          {...props}
          name={field.name}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        />
      </label>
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
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const error = fieldError(field);
  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
        Crew bio (optional)
      </label>
      <textarea
        id={inputId}
        name={field.name}
        className={fieldClassName}
        rows={4}
        maxLength={500}
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
      />
      <p id={hintId} className="text-sm text-slate-600">
        Up to 500 characters.
      </p>
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
