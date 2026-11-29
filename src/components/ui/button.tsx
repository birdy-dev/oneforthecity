import { createLink } from "@tanstack/react-router";
import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

const baseStyles =
  "inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2";

const variants = {
  primary:
    "rounded-2xl bg-black p-4 text-base font-semibold text-white transition-colors duration-200 hover:bg-neutral-800 focus-visible:outline-black",
  text: "font-medium text-blue-700 underline hover:text-blue-900 focus-visible:outline-blue-700",
};

type ButtonStyleProps = {
  variant?: keyof typeof variants;
};

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ComponentPropsWithRef<"button"> & ButtonStyleProps) {
  return (
    <button
      {...props}
      type={type}
      className={cn(
        baseStyles,
        variants[variant],
        "cursor-pointer disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
    />
  );
}

function ButtonAnchor({
  variant = "primary",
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
        baseStyles,
        variants[variant],
        "aria-disabled:cursor-not-allowed aria-disabled:opacity-60",
        className,
      )}
    >
      {children}
    </a>
  );
}

export const ButtonLink = createLink(ButtonAnchor);
