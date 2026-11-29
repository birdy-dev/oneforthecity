import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

export function TextInput({ className, type = "text", ...props }: ComponentPropsWithRef<"input">) {
  return (
    <input data-slot="text-input" type={type} className={cn("ui-input", className)} {...props} />
  );
}
