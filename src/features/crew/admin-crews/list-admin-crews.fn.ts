import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { asc, eq } from "drizzle-orm";

import { requireAdminAuth } from "@/src/lib/auth/admin-auth.server";
import { user } from "@/src/lib/db/auth-schema";
import { getDb } from "@/src/lib/db/db.server";
import { crew, crewMember } from "@/src/lib/db/schema";

export const listAdminCrewsFn = createServerFn({ method: "GET" }).handler(async () => {
  requireAdminAuth();
  setResponseHeader("Cache-Control", "private, no-store");
  const db = getDb();
  return db
    .select({
      id: crew.id,
      slug: crew.slug,
      name: crew.name,
      city: crew.city,
      country: crew.country,
      status: crew.status,
      categories: crew.categories,
      managerId: crew.managerId,
      managerName: user.name,
      managerEmail: user.email,
      memberCount: db.$count(crewMember, eq(crewMember.crewId, crew.id)),
    })
    .from(crew)
    .innerJoin(user, eq(crew.managerId, user.id))
    .orderBy(asc(crew.name));
});
