import { Popover } from "@base-ui/react/popover";
import type { ReactElement, ReactNode } from "react";

export function HelpPopover({
  trigger,
  label,
  children,
}: {
  trigger: ReactElement;
  label: string;
  children: ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger openOnHover render={trigger} />
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={6} className="z-50">
          <Popover.Popup
            aria-label={label}
            initialFocus={false}
            className="max-w-64 rounded-md bg-ui-primary px-3 py-1.5 text-xs text-ui-primary-foreground shadow-sm"
          >
            <Popover.Description>{children}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
