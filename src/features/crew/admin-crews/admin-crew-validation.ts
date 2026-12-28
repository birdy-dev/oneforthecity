import { z } from "zod";

import {
  createCrewInput,
  crewCategoriesInput,
  crewDetailsFormInput,
  crewMemberFormInput,
  managerEmailInput,
  managerNameInput,
  registeredCategoriesInput,
} from "@/src/features/crew/crew-validation";
import { idInput } from "@/src/lib/db/id";

export const managerAssignmentInput = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("existing"),
    id: z.string().min(1, "Choose a crew manager.").pipe(idInput),
  }),
  z.object({ type: z.literal("new"), name: managerNameInput, email: managerEmailInput }),
]);
export type ManagerAssignment = z.input<typeof managerAssignmentInput>;

export const adminCrewIdInput = z.object({ id: idInput });
export const copyAdminCrewInput = createCrewInput.extend({
  id: idInput,
  manager: managerAssignmentInput,
});
export const registerAdminCrewInput = adminCrewIdInput.extend({
  categories: registeredCategoriesInput,
});

export const adminCrewFormInput = crewDetailsFormInput.extend({ categories: crewCategoriesInput });
export const createAdminCrewInput = adminCrewFormInput.extend({
  members: z.array(crewMemberFormInput),
  manager: managerAssignmentInput,
});
export const saveAdminCrewInput = adminCrewFormInput.extend({
  id: idInput,
  // The status the editor loaded, so a save can't undo a change the manager made meanwhile.
  status: z.enum(["draft", "submitted"]),
  // New members have no ID yet: the server assigns it.
  members: z.array(crewMemberFormInput.extend({ id: idInput.optional() })),
  // Removals are explicit, so members the manager added meanwhile are kept.
  removedMemberIds: z.array(idInput),
  // Omitted when the crew keeps its manager.
  manager: managerAssignmentInput.optional(),
});
