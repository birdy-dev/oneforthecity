import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";

import { getDb } from "@/src/lib/db/db.server";
import { idInput } from "@/src/lib/db/id";
import { crew } from "@/src/lib/db/schema";

export const getPublicCrewFn = createServerFn({ method: "GET" })
  .validator(idInput)
  .handler(async ({ data: id }) => {
    const [profile] = await getDb()
      .select({ name: crew.name, categories: crew.categories })
      .from(crew)
      .where(and(eq(crew.id, id), eq(crew.status, "submitted")));
    return profile?.categories.length ? profile : null;
  });
