import { Dialog } from "@base-ui/react/dialog";
import { cn } from "cn";
import type { ComponentPropsWithRef, ComponentPropsWithoutRef } from "react";

import { Button } from "@/src/components/ui/button";

export function DialogContent({ className, ...props }: ComponentPropsWithRef<typeof Dialog.Popup>) {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
      <Dialog.Viewport className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4">
        <Dialog.Popup
          className={cn(
            "w-full max-w-sm space-y-5 rounded-xl border border-slate-200 bg-ui-background p-6 text-ui-foreground shadow-xl transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
            className,
          )}
          {...props}
        />
      </Dialog.Viewport>
    </Dialog.Portal>
  );
}

export function DialogTitle({ className, ...props }: ComponentPropsWithRef<"h2">) {
  return <Dialog.Title className={cn("text-lg font-semibold", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: ComponentPropsWithRef<"p">) {
  return <Dialog.Description className={cn("text-sm text-slate-600", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div className={cn("flex flex-wrap justify-end gap-2", className)} {...props} />;
}

export function DialogCancel({
  children = "Cancel",
  ...props
}: Omit<ComponentPropsWithRef<typeof Dialog.Close>, "render" | "nativeButton">) {
  return (
    <Dialog.Close render={<Button variant="outline" />} {...props}>
      {children}
    </Dialog.Close>
  );
}
