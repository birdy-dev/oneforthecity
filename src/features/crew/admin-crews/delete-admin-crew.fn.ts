import { createServerFn } from "@tanstack/react-start";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";

import { runAdminCrewMutation } from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { adminCrewIdInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { cleanUpDeletedPhotos } from "@/src/features/crew/photo-cleanup.server";
import { crew } from "@/src/lib/db/schema";

export const deleteAdminCrewFn = createServerFn({ method: "POST" })
  .validator(adminCrewIdInput)
  .handler(({ data: { id } }) =>
    runAdminCrewMutation(async (db) => {
      const [deleted] = await db.delete(crew).where(eq(crew.id, id)).returning({ id: crew.id });
      if (!deleted) throw new APIError("NOT_FOUND");
      await cleanUpDeletedPhotos(db);
    }),
  );
