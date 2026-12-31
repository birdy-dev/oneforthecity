import { CircleCheck, Info, LoaderCircle, OctagonX, TriangleAlert } from "lucide-react";
import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";

const toastStyle = {
  fontFamily: "inherit",
  "--normal-bg": "var(--ui-background)",
  "--normal-text": "var(--ui-foreground)",
  "--normal-border": "var(--color-gray-200)",
  "--border-radius": "var(--ui-radius)",
} as CSSProperties;

export function Toaster() {
  return (
    <Sonner
      className="ph-no-capture"
      icons={{
        success: <CircleCheck className="size-4" />,
        info: <Info className="size-4" />,
        warning: <TriangleAlert className="size-4" />,
        error: <OctagonX className="size-4" />,
        loading: <LoaderCircle className="size-4 motion-safe:animate-spin" />,
      }}
      style={toastStyle}
    />
  );
}
