import { cn } from "cn";
import type { ReactNode } from "react";

import { Badge } from "@/src/components/ui/badge";
import type { CrewCategory } from "@/src/features/crew/crew-categories";
import { crewCategoryLabels } from "@/src/features/crew/crew-categories";

// Each discipline keeps one hue: brown for breaking, green for open style.
// The U16 version of a category uses a lighter tint of the same hue.
const categoryStyles = {
  breaking: "bg-brown-100 text-brown-800 ring-brown-700/20",
  u16_breaking: "bg-brown-50 text-brown-700 ring-brown-600/20",
  openstyle: "bg-emerald-100 text-emerald-800 ring-emerald-700/20",
  u16_openstyle: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
} satisfies Record<CrewCategory, string>;

export function CrewCategoryBadge({
  category,
  className,
  children,
}: {
  category: CrewCategory;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Badge className={cn("ring-1 ring-inset", categoryStyles[category], className)}>
      {crewCategoryLabels[category]}
      {children}
    </Badge>
  );
}
