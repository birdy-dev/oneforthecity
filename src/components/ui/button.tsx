import { createLink } from "@tanstack/react-router";
import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

const baseStyles =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-(--ui-radius) font-medium transition-[color,background-color,border-color,box-shadow,transform,translate] motion-safe:not-disabled:not-aria-disabled:active:translate-y-px motion-reduce:transition-none outline-hidden select-none focus-visible:ring-[3px] focus-visible:ring-ui-ring";

const variants = {
  primary: "bg-ui-primary text-ui-primary-foreground shadow-sm hover:bg-ui-primary/90",
  accent: "rounded-full bg-blue-600 font-bold text-white shadow-sm hover:bg-blue-700",
  overlay: "rounded-full bg-black/70 text-white shadow-sm hover:bg-black/90",
  destructive: "bg-red-700 text-white shadow-sm hover:bg-red-800",
  destructiveGhost: "text-red-700 hover:bg-red-50",
  accentGhost: "text-blue-700 hover:bg-blue-50",
  filter: "gap-1.5 rounded-full border border-slate-300 bg-white font-semibold text-slate-700",
  outline: "border border-ui-input bg-ui-background text-ui-foreground shadow-xs hover:bg-ui-muted",
  ghost: "text-ui-foreground hover:bg-ui-muted",
  link: "text-blue-700 underline hover:text-blue-900 focus-visible:ring-blue-700",
};

const sizes = {
  sm: "min-h-8 px-3 text-xs",
  compact: "min-h-9 px-4 text-sm",
  md: "min-h-10 px-4 text-sm",
  lg: "min-h-11 px-6 text-base",
  icon: "size-10",
};

type ButtonStyleProps = {
  variant?: keyof typeof variants | "text";
  size?: keyof typeof sizes;
};

function buttonStyles({ variant = "primary", size }: ButtonStyleProps) {
  const styleVariant = variant === "text" ? "link" : variant;
  return cn(
    baseStyles,
    variants[styleVariant],
    size ? sizes[size] : styleVariant !== "link" && sizes.md,
  );
}

export function ButtonGroup({ className, ...props }: ComponentPropsWithRef<"div">) {
  return (
    <div
      {...props}
      className={cn(
        "flex min-w-0 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-ui-background shadow-xs",
        "*:min-w-0 *:shrink *:rounded-none *:font-semibold *:first:rounded-l-lg *:last:rounded-r-lg *:focus-visible:z-10 sm:*:text-sm",
        className,
      )}
    />
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentPropsWithRef<"button"> & ButtonStyleProps) {
  return (
    <button
      {...props}
      type={type}
      className={cn(
        buttonStyles({ variant, size }),
        "cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    />
  );
}

export function ButtonAnchor({
  variant,
  size,
  children,
  className,
  disabled,
  ...props
}: ComponentPropsWithRef<"a"> & ButtonStyleProps & { disabled?: boolean }) {
  return (
    <a
      {...props}
      href={disabled ? undefined : props.href}
      role={disabled ? "link" : props.role}
      aria-disabled={disabled || props["aria-disabled"]}
      className={cn(
        buttonStyles({ variant, size }),
        "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        className,
      )}
    >
      {children}
    </a>
  );
}

export const ButtonLink = createLink(ButtonAnchor);
