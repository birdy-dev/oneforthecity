import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

export function Select({ className, ...props }: ComponentPropsWithRef<"select">) {
  return <select data-slot="select" className={cn("ui-select", className)} {...props} />;
}
