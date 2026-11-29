import type { ReactElement } from "react";

import { HelpPopover } from "@/src/components/ui/help-popover";
import { crewSizeRequirement } from "@/src/features/crew/crew-limits";

export function CrewSizePopover({ trigger }: { trigger: ReactElement }) {
  return (
    <HelpPopover label="Crew size requirements" trigger={trigger}>
      {crewSizeRequirement}
    </HelpPopover>
  );
}
