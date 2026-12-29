import { createServerFn } from "@tanstack/react-start";

import {
  resolveManager,
  toCrewDetails,
  writeLineup,
  runAdminCrewMutation,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { createAdminCrewInput } from "@/src/features/crew/admin-crews/admin-crew-validation";
import { createId } from "@/src/lib/db/id";
import { crew } from "@/src/lib/db/schema";

export const createAdminCrewFn = createServerFn({ method: "POST" })
  .validator(createAdminCrewInput)
  .handler(({ data: input }) =>
    runAdminCrewMutation(async (db) => {
      const id = createId();
      const details = toCrewDetails(input);
      const owner = await resolveManager(db, input.manager);
      await writeLineup(db, id, input, {
        account: owner.account,
        writeCrew: db.insert(crew).values({ ...details, id, managerId: owner.id }),
        notify: true,
      });
      return { slug: details.slug };
    }),
  );
