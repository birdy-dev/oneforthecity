import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { asc, eq, sql } from "drizzle-orm";

import { crewSlugInput } from "@/src/features/crew/crew-validation";
import { requireAdminAuth } from "@/src/lib/auth/admin-auth.server";
import { user } from "@/src/lib/db/auth-schema";
import { getDb } from "@/src/lib/db/db.server";
import { crew, crewMember } from "@/src/lib/db/schema";

export const getAdminCrewFn = createServerFn({ method: "GET" })
  .validator(crewSlugInput)
  .handler(async ({ data: slug }) => {
    requireAdminAuth();
    setResponseHeader("Cache-Control", "private, no-store");
    const db = getDb();
    const [[details], members] = await db.batch([
      db
        .select({
          id: crew.id,
          photoUpdatedAt: crew.photoUpdatedAt,
          slug: crew.slug,
          name: crew.name,
          city: crew.city,
          country: crew.country,
          instagram: crew.instagram,
          bio: crew.bio,
          status: crew.status,
          categories: crew.categories,
          managerId: crew.managerId,
          // Alias joined columns: D1 batch results are keyed by column name.
          managerName: sql<string>`${user.name}`.as("manager_name"),
          managerEmail: sql<string>`${user.email}`.as("manager_email"),
        })
        .from(crew)
        .innerJoin(user, eq(crew.managerId, user.id))
        .where(eq(crew.slug, slug)),
      db
        .select({
          id: crewMember.id,
          photoUpdatedAt: crewMember.photoUpdatedAt,
          firstName: crewMember.firstName,
          lastName: crewMember.lastName,
          alias: crewMember.alias,
          instagram: crewMember.instagram,
          under16: crewMember.under16,
        })
        .from(crewMember)
        .innerJoin(crew, eq(crewMember.crewId, crew.id))
        .where(eq(crew.slug, slug))
        // Keep members in insertion order when IDs are random.
        .orderBy(asc(sql`${crewMember}.rowid`)),
    ]);
    return details ? { crew: details, members } : null;
  });
