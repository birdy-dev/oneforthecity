import { createServerFn } from "@tanstack/react-start";
import { APIError } from "better-auth/api";
import { and, eq, sql } from "drizzle-orm";

import {
  runAdminCrewMutation,
  changedCrew,
  crewEdit,
  resolveManager,
  toCrewDetails,
  writeLineup,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { saveAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { user } from "@/src/lib/db/auth-schema";
import { crew, crewMember } from "@/src/lib/db/schema";

export const saveAdminCrewFn = createServerFn({ method: "POST" })
  .validator(saveAdminCrewInput)
  .handler(({ data: input }) =>
    runAdminCrewMutation(async (db) => {
      const { id, revision, categories, members, removedMemberIds } = input;
      const [[existing], currentMembers] = await db.batch([
        db
          .select({
            revision: crew.revision,
            categories: crew.categories,
            // Alias joined columns: D1 batch results are keyed by column name.
            managerEmail: sql<string>`${user.email}`.as("manager_email"),
          })
          .from(crew)
          .innerJoin(user, eq(crew.managerId, user.id))
          .where(eq(crew.id, id)),
        db.select({ id: crewMember.id }).from(crewMember).where(eq(crewMember.crewId, id)),
      ]);
      if (!existing) throw new APIError("NOT_FOUND");
      if (existing.revision !== revision) throw changedCrew();
      if (existing.categories.length > 0 && categories.length === 0) {
        throw new APIError("BAD_REQUEST", {
          message: "Select at least one category, or unregister the crew instead.",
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
      const owner = input.manager && (await resolveManager(db, input.manager));
      const inCrew = eq(crewMember.crewId, id);
      const statements = [
        db.insert(crewEdit).values({ id, revision }),
        ...(owner?.statements ?? []),
        // Clear the categories first so the U16 triggers check the new lineup, not a partial one.
        db
          .update(crew)
          .set({
            ...details,
            managerId: owner?.id,
            categories: [],
            status: "draft",
          })
          .where(eq(crew.id, id)),
        ...removedMemberIds.map((memberId) =>
          db.delete(crewMember).where(and(eq(crewMember.id, memberId), inCrew)),
        ),
      ];
      const notify = existing.categories.length
        ? undefined
        : (owner?.email ?? existing.managerEmail);
      await writeLineup(db, statements, id, input, notify);
      return { slug: details.slug };
    }),
  );
