import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

import { ButtonAnchor } from "@/src/components/ui/button";
import { normalizeInstagramHandle } from "@/src/components/ui/instagram/instagram-handle";

export function InstagramLink({
  handle,
  variant = "plain",
  className,
  ...props
}: Omit<ComponentPropsWithRef<"a">, "children" | "href"> & {
  handle: string | null | undefined;
  variant?: "plain" | "button";
}) {
  const username = normalizeInstagramHandle(handle);
  if (!username) return null;

  const label = `@${username}`;
  const linkProps = {
    "aria-label": `${label} on Instagram`,
    ...props,
    href: `https://www.instagram.com/${encodeURIComponent(username)}/`,
  };
  const content = <span className="min-w-0 wrap-break-word">{label}</span>;

  return variant === "button" ? (
    <ButtonAnchor variant="link" className={className} {...linkProps}>
      {content}
    </ButtonAnchor>
  ) : (
    <a className={cn("text-blue-700 hover:underline", className)} {...linkProps}>
      {content}
    </a>
  );
}
