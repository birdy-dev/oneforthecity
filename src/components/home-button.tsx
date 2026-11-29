import { cn } from "cn";
import { ArrowLeft } from "lucide-react";

import { ButtonLink } from "@/src/components/ui/button";

type HomeButtonProps = {
  className?: string;
  showArrow?: boolean;
};

export function HomeButton({ className, showArrow = true }: HomeButtonProps) {
  return (
    <ButtonLink
      className={cn(
        "size-fit flex-none gap-1 rounded-full px-3.5 py-1 text-sm shadow-xs",
        className,
      )}
      to="/"
    >
      {showArrow ? <ArrowLeft size={16} /> : null}
      Home
    </ButtonLink>
  );
}
