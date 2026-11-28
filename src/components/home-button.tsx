import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowLeft } from "lucide-react";

import { buttonStyles } from "@/src/components/button";

type HomeButtonProps = {
  className?: string;
  showArrow?: boolean;
};

export function HomeButton({ className, showArrow = true }: HomeButtonProps) {
  return (
    <Link
      className={cn(
        buttonStyles,
        "size-fit flex-none gap-1 rounded-full px-3.5 py-1 text-sm shadow-xs",
        className,
      )}
      to="/"
    >
      {showArrow ? <ArrowLeft size={16} /> : null}
      Home
    </Link>
  );
}
