import { APIError, createAuthEndpoint, formCsrfMiddleware } from "better-auth/api";
import { and, asc, eq, ne, notExists } from "drizzle-orm";
import { z } from "zod";

import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import {
  createCrewInput,
  crewSlugForName,
  crewSlugInput,
  saveCrewInput,
} from "@/src/features/crew/crew-validation";
import { auth, crewScope } from "@/src/features/crew/manage-crews/crew-access.server";
import type { Db } from "@/src/lib/db/db.server";
import { crew } from "@/src/lib/db/schema";

const crewDetails = {
  slug: crew.slug,
  name: crew.name,
  city: crew.city,
  country: crew.country,
  instagram: crew.instagram,
  bio: crew.bio,
};

const crewAccess = auth(["crew_manager"]);

export function crewAuthPlugin(db: Db) {
  return {
    id: "crew-registration",
    endpoints: {
      createCrew: createAuthEndpoint(
        "/create-crew",
        {
          method: "POST",
          body: createCrewInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const { name } = ctx.body;
          const slug = crewSlugForName(name);
          try {
            const [created] = await db
              .insert(crew)
              .values({ slug, name, managerId: ctx.context.crewManagerId })
              .onConflictDoNothing({ target: crew.slug })
              .returning({ slug: crew.slug });
            if (!created) {
              throw new APIError("CONFLICT", { message: "That crew name is already taken." });
            }
          } catch (error) {
            if (
              error instanceof Error &&
              error.cause instanceof Error &&
              error.cause.message.includes("crew_manager_limit_reached")
            ) {
              throw new APIError("CONFLICT", {
                code: "CREW_MANAGER_LIMIT_REACHED",
                message: `You can manage up to ${maxManagedCrews} crews.`,
              });
            }
            throw error;
          }
          return ctx.json({ slug });
        },
      ),
      listManagedCrews: createAuthEndpoint(
        "/list-managed-crews",
        { method: "GET", requireHeaders: true, use: [crewAccess] },
        async (ctx) => {
          const crews = await db
            .select({ slug: crew.slug, name: crew.name })
            .from(crew)
            .where(crewScope(ctx.context.crewManagerId))
            .orderBy(asc(crew.name));
          return ctx.json({ crews }, { headers: { "Cache-Control": "private, no-store" } });
        },
      ),
      getManagedCrew: createAuthEndpoint(
        "/get-managed-crew",
        {
          method: "GET",
          query: z.object({ slug: crewSlugInput }),
          requireHeaders: true,
          use: [crewAccess],
        },
        async (ctx) => {
          const [details] = await db
            .select(crewDetails)
            .from(crew)
            .where(and(eq(crew.slug, ctx.query.slug), crewScope(ctx.context.crewManagerId)));
          if (!details) throw new APIError("NOT_FOUND");
          return ctx.json({ crew: details }, { headers: { "Cache-Control": "private, no-store" } });
        },
      ),
      updateManagedCrew: createAuthEndpoint(
        "/update-managed-crew",
        {
          method: "POST",
          body: saveCrewInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const { slug, name, city, country, instagram, bio } = ctx.body;
          const nextSlug = crewSlugForName(name);
          const accessibleCrew = and(eq(crew.slug, slug), crewScope(ctx.context.crewManagerId));
          const conflictingCrew = db
            .select({ slug: crew.slug })
            .from(crew)
            .where(and(eq(crew.slug, nextSlug), ne(crew.slug, slug)));
          const [updated] = await db
            .update(crew)
            .set({
              slug: nextSlug,
              name,
              city: city || null,
              country: country || null,
              instagram: instagram || null,
              bio: bio || null,
            })
            .where(and(accessibleCrew, notExists(conflictingCrew)))
            .returning(crewDetails);
          if (!updated) {
            const [existing] = await db
              .select({ slug: crew.slug })
              .from(crew)
              .where(accessibleCrew);
            if (!existing) throw new APIError("NOT_FOUND");
            throw new APIError("CONFLICT", { message: "That crew name is already taken." });
          }
          return ctx.json({ crew: updated });
        },
      ),
    },
  };
}
