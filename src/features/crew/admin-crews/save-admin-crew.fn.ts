import { createServerFn } from "@tanstack/react-start";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";

import {
  runAdminCrewMutation,
  resolveManager,
  toCrewDetails,
  saveCrewAndLineup,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { saveAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { crew, crewMember } from "@/src/lib/db/schema";

export const saveAdminCrewFn = createServerFn({ method: "POST" })
  .validator(saveAdminCrewInput)
  .handler(({ data: input }) =>
    runAdminCrewMutation(async (db) => {
      const { id, categories, members, removedMemberIds } = input;
      const [[existing], currentMembers] = await db.batch([
        db.select({ categories: crew.categories }).from(crew).where(eq(crew.id, id)),
        db.select({ id: crewMember.id }).from(crewMember).where(eq(crewMember.crewId, id)),
      ]);
      if (!existing) throw new APIError("NOT_FOUND");
      const wasRegistered = existing.categories.length > 0;
      if (wasRegistered && categories.length === 0) {
        throw new APIError("BAD_REQUEST", {
          message: "Select at least one category, or withdraw the registration instead.",
        });
      }
      const currentIds = new Set(currentMembers.map((member) => member.id));
      const requestedIds = [...removedMemberIds, ...members.flatMap(({ id }) => (id ? [id] : []))];
      if (
        new Set(requestedIds).size !== requestedIds.length ||
        requestedIds.some((id) => !currentIds.has(id))
      ) {
        throw new APIError("BAD_REQUEST", {
          message: "Invalid lineup. Reopen the editor and try again.",
        });
      }

      const details = toCrewDetails(input);
      const owner = input.manager && (await resolveManager(db, input.manager, id));
      await saveCrewAndLineup(db, id, input, {
        account: owner?.account,
        writeCrew: db
          .update(crew)
          .set({
            ...details,
            managerId: owner?.id,
            categories: [],
            status: "draft",
          })
          .where(eq(crew.id, id)),
        currentMemberCount: currentMembers.length,
        removedMemberIds,
        wasRegistered,
      });
      return { slug: details.slug };
    }),
  );
