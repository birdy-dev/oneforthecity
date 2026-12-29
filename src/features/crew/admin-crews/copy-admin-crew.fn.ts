import { createServerFn } from "@tanstack/react-start";
import { APIError } from "better-auth/api";
import { asc, eq, sql } from "drizzle-orm";

import {
  runAdminCrewMutation,
  createAdminCrew,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { copyAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { crew, crewMember } from "@/src/lib/db/schema";

export const copyAdminCrewFn = createServerFn({ method: "POST" })
  .validator(copyAdminCrewInput)
  .handler(({ data: { id, name, manager } }) =>
    runAdminCrewMutation(async (db) => {
      const [[source], members] = await db.batch([
        db.select().from(crew).where(eq(crew.id, id)),
        db
          .select()
          .from(crewMember)
          .where(eq(crewMember.crewId, id))
          .orderBy(asc(sql`rowid`)),
      ]);
      if (!source) throw new APIError("NOT_FOUND");
      return createAdminCrew(db, {
        name,
        manager,
        categories: [],
        city: source.city ?? "",
        country: source.country ?? "",
        instagram: source.instagram ?? "",
        bio: source.bio ?? "",
        members: members.map(({ firstName, lastName, alias, instagram, under16 }) => ({
          firstName,
          lastName,
          alias: alias ?? "",
          instagram: instagram ?? "",
          under16,
        })),
      });
    }),
  );
