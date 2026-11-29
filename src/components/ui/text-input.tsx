import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

import { singleLineFieldStyles } from "@/src/components/ui/form-control-styles";

export function TextInput({ className, type = "text", ...props }: ComponentPropsWithRef<"input">) {
  return (
    <input
      data-slot="text-input"
      type={type}
      className={cn(
        singleLineFieldStyles,
        "placeholder:text-ui-muted-foreground placeholder:opacity-100",
        className,
      )}
      {...props}
    />
  );
}
