import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

export function Label({
  className,
  htmlFor,
  ...props
}: ComponentPropsWithRef<"label"> & { htmlFor: string }) {
  return (
    <label className={cn("cursor-pointer select-none", className)} htmlFor={htmlFor} {...props} />
  );
}
