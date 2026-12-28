import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";

import { getDb } from "@/src/lib/db/db.server";
import { crew } from "@/src/lib/db/schema";

export const countPublicCrewsFn = createServerFn({ method: "GET" }).handler(async () => {
  return getDb().$count(crew, eq(crew.status, "submitted"));
});
