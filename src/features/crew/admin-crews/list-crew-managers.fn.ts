import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { asc, eq } from "drizzle-orm";

import { requireAdminAuth } from "@/src/lib/auth/admin-auth.server";
import { user } from "@/src/lib/db/auth-schema";
import { getDb } from "@/src/lib/db/db.server";
import { crew } from "@/src/lib/db/schema";

export const listCrewManagersFn = createServerFn({ method: "GET" }).handler(async () => {
  requireAdminAuth();
  setResponseHeader("Cache-Control", "private, no-store");
  const db = getDb();
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      crewCount: db.$count(crew, eq(crew.managerId, user.id)),
    })
    .from(user)
    .orderBy(asc(user.name), asc(user.email));
});
