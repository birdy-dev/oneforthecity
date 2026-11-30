import { cn } from "cn";
import type { ComponentPropsWithoutRef } from "react";

const variants = {
  muted: "bg-slate-100 px-2 py-0.5 text-slate-700",
  ghost: "bg-transparent px-2 py-0.5 text-slate-600 hover:bg-transparent",
  outline: "border border-stone-300 bg-white px-3 py-1 text-stone-600",
};

type BadgeVariant = keyof typeof variants;

export function badgeStyles(variant: BadgeVariant = "muted", className?: string) {
  return cn(
    "inline-flex items-center gap-1 rounded-full text-xs font-medium",
    variants[variant],
    className,
  );
}

export function Badge({
  variant,
  className,
  ...props
}: ComponentPropsWithoutRef<"span"> & { variant?: BadgeVariant }) {
  return <span className={badgeStyles(variant, className)} {...props} />;
}
