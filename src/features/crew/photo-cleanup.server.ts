import { inArray } from "drizzle-orm";

import { getPhotoBucket, photoKey } from "@/src/features/crew/photo-storage.server";
import type { Db } from "@/src/lib/db/db.server";
import { pendingPhotoDeletion } from "@/src/lib/db/schema";

// R2 deletes are idempotent. Retry any unfinished work on the next deletion.
export async function cleanUpDeletedPhotos(db: Db) {
  try {
    const pending = await db.select().from(pendingPhotoDeletion).limit(100);
    if (!pending.length) return;
    await getPhotoBucket().delete(
      pending.map(({ crewId, memberId }) => photoKey(crewId, memberId ?? undefined)),
    );
    await db.delete(pendingPhotoDeletion).where(
      inArray(
        pendingPhotoDeletion.id,
        pending.map(({ id }) => id),
      ),
    );
  } catch (error) {
    // The lineup mutation has already committed. Do not prompt the user to retry it.
    console.error("Could not clean up deleted crew photos", error);
  }
}
