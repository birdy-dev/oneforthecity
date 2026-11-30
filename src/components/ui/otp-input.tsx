import { OTPField } from "@base-ui/react/otp-field";
import { cn } from "cn";
import type { ComponentProps } from "react";

import { fieldSurfaceStyles } from "@/src/components/ui/form-control-styles";

type OtpInputProps = Omit<
  ComponentProps<typeof OTPField.Root>,
  "children" | "length" | "validationType"
> & {
  /** Number of characters in the code. Defaults to six. */
  length?: number;
  /** Number of slots per group. Omit to display all slots in one group. */
  groupSize?: number;
  /** Defaults to numeric. Use alphanumeric-insensitive to normalize letters to uppercase. */
  validationType?: OTPField.Root.ValidationType | "alphanumeric-insensitive";
};

const rootStyles = "flex w-fit max-w-full items-center gap-4 has-disabled:opacity-50";
const slotStyles = cn(
  fieldSurfaceStyles,
  "h-10 w-10 min-w-0 grow rounded-md text-center text-base text-ui-foreground tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ui-ring disabled:cursor-not-allowed aria-invalid:border-ui-destructive data-invalid:border-ui-destructive",
);

export function OtpInput({
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  className,
  length = 6,
  groupSize = length,
  validationType = "numeric",
  normalizeValue,
  ...props
}: OtpInputProps) {
  const slots = Number.isInteger(length) && length > 0 ? length : 0;
  const slotsPerGroup = Number.isInteger(groupSize) && groupSize > 0 ? groupSize : slots || 1;
  const caseInsensitive = validationType === "alphanumeric-insensitive";
  const normalizeCode = caseInsensitive
    ? (value: string) => {
        const uppercase = value.toUpperCase();
        return normalizeValue?.(uppercase).toUpperCase() ?? uppercase;
      }
    : normalizeValue;

  return (
    <OTPField.Root
      data-slot="otp-input"
      length={length}
      validationType={caseInsensitive ? "alphanumeric" : validationType}
      normalizeValue={normalizeCode}
      aria-describedby={describedBy}
      aria-invalid={ariaInvalid}
      className={
        typeof className === "function"
          ? (state) => cn(rootStyles, className(state))
          : cn(rootStyles, className)
      }
      {...props}
    >
      {Array.from({ length: Math.ceil(slots / slotsPerGroup) }, (_, group) => {
        const start = group * slotsPerGroup;
        const count = Math.min(slotsPerGroup, slots - start);

        return (
          <div key={start} className="flex min-w-0 grow gap-2">
            {Array.from({ length: count }, (_, offset) => {
              const index = start + offset;

              return (
                <OTPField.Input
                  key={index}
                  data-slot="otp-input-slot"
                  className={slotStyles}
                  autoCapitalize="off"
                  aria-label={index > 0 ? `Character ${index + 1} of ${slots}` : undefined}
                  aria-describedby={describedBy}
                  aria-invalid={ariaInvalid}
                />
              );
            })}
          </div>
        );
      })}
    </OTPField.Root>
  );
}

export type { OtpInputProps };
