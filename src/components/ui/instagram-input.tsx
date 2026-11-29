import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

import { TextInput } from "@/src/components/ui/text-input";

type InstagramInputProps = Omit<
  ComponentPropsWithRef<typeof TextInput>,
  "type" | "value" | "defaultValue" | "onChange"
> & {
  value: string;
  onValueChange: (value: string) => void;
};

export function InstagramInput({
  className,
  onBlur,
  onValueChange,
  value,
  ...props
}: InstagramInputProps) {
  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ui-muted-foreground"
      >
        @
      </span>
      <TextInput
        autoCapitalize="none"
        spellCheck={false}
        maxLength={31}
        placeholder="username"
        {...props}
        type="text"
        className={cn("pl-8", className)}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onBlur={(event) => {
          const handle = event.currentTarget.value.trim().replace(/^@+/, "");
          if (handle !== event.currentTarget.value) onValueChange(handle);
          onBlur?.(event);
        }}
      />
    </div>
  );
}
