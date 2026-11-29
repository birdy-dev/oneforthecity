import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

import { singleLineFieldStyles } from "@/src/components/ui/form-control-styles";

export function Select({ className, ...props }: ComponentPropsWithRef<"select">) {
  return <select data-slot="select" className={cn(singleLineFieldStyles, className)} {...props} />;
}
