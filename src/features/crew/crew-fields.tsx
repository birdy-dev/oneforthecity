import { Checkbox } from "@base-ui/react/checkbox";
import { Check, Pencil } from "lucide-react";
import { type ComponentPropsWithoutRef, type ReactNode, useId } from "react";

import { Button, ButtonLink } from "@/src/components/ui/button";
import { InstagramInput } from "@/src/components/ui/instagram/instagram-input";
import { Label } from "@/src/components/ui/label";
import { OtpInput } from "@/src/components/ui/otp-input";
import { TextInput } from "@/src/components/ui/text-input";
import { Textarea } from "@/src/components/ui/textarea";

export function CrewCheckboxCard({
  children,
  ...props
}: ComponentPropsWithoutRef<typeof Checkbox.Root>) {
  const id = useId();
  return (
    <Label
      htmlFor={id}
      className="flex items-center gap-3 rounded-xl border border-ui-input/50 bg-ui-muted/40 px-3 py-3 text-sm font-medium transition-colors hover:bg-ui-muted has-data-checked:border-ui-input has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50"
    >
      <Checkbox.Root
        {...props}
        id={id}
        className="grid size-4 shrink-0 cursor-pointer place-items-center rounded-[5px] border border-ui-input bg-ui-background shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ui-ring focus-visible:ring-offset-2 data-checked:border-ui-primary data-checked:bg-ui-primary data-checked:text-ui-primary-foreground data-disabled:cursor-not-allowed"
      >
        <Checkbox.Indicator>
          <Check aria-hidden="true" size={12} strokeWidth={3} />
        </Checkbox.Indicator>
      </Checkbox.Root>
      {children}
    </Label>
  );
}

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

type InputFieldProps = Omit<ComponentPropsWithoutRef<"input">, "value" | "onChange"> & {
  label: string;
  kind?: "instagram";
  value: string;
  onValueChange: (value: string) => void;
  errorMessage?: ReactNode;
};

export function Field({
  field,
  errorMessage,
  ...props
}: Omit<InputFieldProps, "name" | "value" | "onBlur" | "onValueChange"> & { field: TextField }) {
  return (
    <InputField
      {...props}
      name={field.name}
      value={field.state.value}
      onBlur={field.handleBlur}
      onValueChange={field.handleChange}
      errorMessage={errorMessage ?? fieldError(field)}
    />
  );
}

export function InputField({
  "aria-describedby": describedBy,
  errorMessage: error,
  onValueChange,
  id,
  kind,
  label,
  required = true,
  ...props
}: InputFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${generatedId}-error`;
  const inputProps = {
    ...props,
    id: inputId,
    required,
    "aria-invalid": Boolean(error),
    "aria-describedby": [describedBy, error && errorId].filter(Boolean).join(" ") || undefined,
  };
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
      {kind === "instagram" ? (
        <InstagramInput {...inputProps} onValueChange={onValueChange} />
      ) : (
        <TextInput {...inputProps} onChange={(event) => onValueChange(event.target.value)} />
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function CrewManagerEmailField({
  email,
  disabled,
  changeLabel = "Change email",
  onChangeEmail,
}: {
  email: string;
  changeLabel?: string;
  disabled?: boolean;
  onChangeEmail?: () => void;
}) {
  const inputId = useId();
  const changeProps = {
    variant: "ghost",
    size: "sm",
    // Centered with margins: the pressed style of `Button` replaces any translate.
    className: "absolute inset-y-0 end-1 my-auto h-8 gap-1",
    "aria-label": changeLabel,
    disabled,
  } as const;

  return (
    <div className="space-y-1">
      <Label htmlFor={inputId} className="block cursor-auto text-sm font-medium text-slate-800">
        Crew manager email
      </Label>
      <div className="relative">
        <TextInput
          id={inputId}
          className="pe-24 disabled:cursor-auto"
          type="email"
          value={email}
          disabled
        />
        {onChangeEmail ? (
          <Button {...changeProps} onClick={onChangeEmail}>
            <Pencil size="1em" aria-hidden="true" />
            Change
          </Button>
        ) : (
          <ButtonLink {...changeProps} to="/signin">
            <Pencil size="1em" aria-hidden="true" />
            Change
          </ButtonLink>
        )}
      </div>
    </div>
  );
}

export function CrewCodeField({ field, disabled }: { field: TextField; disabled?: boolean }) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const error = fieldError(field);

  return (
    <div className="space-y-1">
      <Label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
        We sent a 6-digit code to your email
        <span aria-hidden="true" className="ml-1 text-ui-destructive">
          *
        </span>
      </Label>
      <OtpInput
        className="w-full"
        id={inputId}
        name={field.name}
        length={6}
        validationType="numeric"
        autoComplete="one-time-code"
        autoSubmit
        disabled={disabled}
        required
        value={field.state.value}
        onValueChange={field.handleChange}
        onBlur={field.handleBlur}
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
