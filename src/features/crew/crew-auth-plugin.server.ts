import {
  APIError,
  createAuthEndpoint,
  formCsrfMiddleware,
  getAuthoritativeSessionFromCtx,
  sessionMiddleware,
} from "better-auth/api";
import { and, asc, eq, ne, notExists } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { z } from "zod";

import { maxManagedCrews } from "@/src/features/crew/crew-limits";
import {
  createCrewInput,
  crewSlugForName,
  crewSlugInput,
  saveCrewInput,
} from "@/src/features/crew/crew-validation";
import { crew } from "@/src/lib/db/schema";

const crewDetails = {
  slug: crew.slug,
  name: crew.name,
  city: crew.city,
  country: crew.country,
  instagram: crew.instagram,
  bio: crew.bio,
};

export function crewAuthPlugin(db: DrizzleD1Database) {
  return {
    id: "crew-registration",
    endpoints: {
      createCrew: createAuthEndpoint(
        "/create-crew",
        { method: "POST", body: createCrewInput, requireHeaders: true, use: [formCsrfMiddleware] },
        async (ctx) => {
          const { name } = ctx.body;
          const slug = crewSlugForName(name);
          const session = await getAuthoritativeSessionFromCtx(ctx);
          if (!session?.user.emailVerified) throw new APIError("UNAUTHORIZED");

          try {
            const [created] = await db
              .insert(crew)
              .values({ slug, name, managerId: session.user.id })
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
        { method: "GET", use: [sessionMiddleware] },
        async (ctx) => {
          if (!ctx.context.session.user.emailVerified) {
            throw new APIError("FORBIDDEN", { message: "Verify your email to view your crews." });
          }
          const crews = await db
            .select({ slug: crew.slug, name: crew.name })
            .from(crew)
            .where(eq(crew.managerId, ctx.context.session.user.id))
            .orderBy(asc(crew.name));
          return ctx.json({ crews }, { headers: { "Cache-Control": "private, no-store" } });
        },
      ),
      getManagedCrew: createAuthEndpoint(
        "/get-managed-crew",
        { method: "GET", query: z.object({ slug: crewSlugInput }), requireHeaders: true },
        async (ctx) => {
          const [record] = await db
            .select({ ...crewDetails, managerId: crew.managerId })
            .from(crew)
            .where(eq(crew.slug, ctx.query.slug));
          if (!record) throw new APIError("NOT_FOUND");

          const session = await getAuthoritativeSessionFromCtx(ctx);
          if (!session?.user.emailVerified) throw new APIError("UNAUTHORIZED");

          const { managerId, ...details } = record;
          if (managerId !== session.user.id) throw new APIError("NOT_FOUND");
          return ctx.json({ crew: details }, { headers: { "Cache-Control": "private, no-store" } });
        },
      ),
      updateManagedCrew: createAuthEndpoint(
        "/update-managed-crew",
        { method: "POST", body: saveCrewInput, requireHeaders: true, use: [formCsrfMiddleware] },
        async (ctx) => {
          const session = await getAuthoritativeSessionFromCtx(ctx);
          if (!session?.user.emailVerified) throw new APIError("UNAUTHORIZED");

          const { slug, name, city, country, instagram, bio } = ctx.body;
          const nextSlug = crewSlugForName(name);
          const ownedCrew = and(eq(crew.slug, slug), eq(crew.managerId, session.user.id));
          const conflictingCrew = db
            .select({ slug: crew.slug })
            .from(crew)
            .where(and(eq(crew.slug, nextSlug), ne(crew.slug, slug)));
          const [updated] = await db
            .update(crew)
            .set({
              slug: nextSlug,
              name,
              city,
              country: country || null,
              instagram,
              bio: bio || null,
            })
            .where(and(ownedCrew, notExists(conflictingCrew)))
            .returning(crewDetails);
          if (!updated) {
            const [existing] = await db.select({ slug: crew.slug }).from(crew).where(ownedCrew);
            if (!existing) throw new APIError("NOT_FOUND");
            throw new APIError("CONFLICT", { message: "That crew name is already taken." });
          }
          return ctx.json({ crew: updated });
        },
      ),
    },
  };
}
