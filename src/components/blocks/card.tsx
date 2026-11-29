import { cn } from "cn";
import type { ComponentPropsWithoutRef } from "react";

const sectionPadding = "px-4 py-4 sm:px-6";

export function Card({
  as: Element = "section",
  className,
  ...props
}: ComponentPropsWithoutRef<"section"> & { as?: "article" | "section" }) {
  return (
    <Element
      className={cn(
        "divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-xs",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentPropsWithoutRef<"header">) {
  return <header className={cn(sectionPadding, className)} {...props} />;
}

export function CardBody({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={cn(sectionPadding, className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentPropsWithoutRef<"footer">) {
  return <footer className={cn(sectionPadding, className)} {...props} />;
}
