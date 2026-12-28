import { Dialog } from "@base-ui/react/dialog";
import { CircleCheck } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { DialogContent, DialogDescription, DialogTitle } from "@/src/components/ui/dialog";

/** Confirms a registration. Opens right away: give it a new key to show it again. */
export function RegistrationCompleteDialog() {
  return (
    <Dialog.Root defaultOpen>
      <DialogContent className="text-center">
        <CircleCheck size={56} className="mx-auto text-green-600" aria-hidden="true" />
        <div className="space-y-2">
          <DialogTitle>Register Complete!</DialogTitle>
          <DialogDescription>
            Please inform Crew Manager to finish verification in their provided email
          </DialogDescription>
        </div>
        <Dialog.Close render={<Button className="w-full" />}>Done</Dialog.Close>
      </DialogContent>
    </Dialog.Root>
  );
}
