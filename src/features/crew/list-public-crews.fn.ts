import { createServerFn } from "@tanstack/react-start";
import { asc, eq } from "drizzle-orm";

import { getDb } from "@/src/lib/db/db.server";
import { crew, crewMember } from "@/src/lib/db/schema";

// Public data only: never select member details or manager fields here.
export const listPublicCrewsFn = createServerFn({ method: "GET" }).handler(async () => {
  const db = getDb();
  return db
    .select({
      id: crew.id,
      photoUpdatedAt: crew.photoUpdatedAt,
      slug: crew.slug,
      name: crew.name,
      city: crew.city,
      country: crew.country,
      instagram: crew.instagram,
      categories: crew.categories,
      memberCount: db.$count(crewMember, eq(crewMember.crewId, crew.id)),
    })
    .from(crew)
    .where(eq(crew.status, "submitted"))
    .orderBy(asc(crew.name));
});
