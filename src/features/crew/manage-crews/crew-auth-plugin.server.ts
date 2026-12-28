import { APIError, createAuthEndpoint, formCsrfMiddleware } from "better-auth/api";
import { and, asc, between, eq, exists, gt, lt, ne, notExists, sql } from "drizzle-orm";
import { z } from "zod";

import { u16CrewEligibilityMessage } from "@/src/features/crew/crew-categories";
import {
  crewSizeRequirement,
  maxCrewMembers,
  maxManagedCrews,
  minCrewMembers,
} from "@/src/features/crew/crew-limits";
import {
  addCrewMemberInput,
  createCrewInput,
  crewSlugForName,
  crewSlugInput,
  deleteCrewInput,
  deleteCrewMemberInput,
  finalizeCrewInput,
  reopenCrewInput,
  saveCrewInput,
  updateCrewMemberInput,
} from "@/src/features/crew/crew-validation";
import { auth, crewScope } from "@/src/features/crew/manage-crews/crew-access.server";
import type { Db } from "@/src/lib/db/db.server";
import { createId } from "@/src/lib/db/id";
import { crew, crewMember } from "@/src/lib/db/schema";
import { sendEmail } from "@/src/lib/email/email.server";

const crewDetails = {
  slug: crew.slug,
  name: crew.name,
  city: crew.city,
  country: crew.country,
  instagram: crew.instagram,
  bio: crew.bio,
  status: crew.status,
  categories: crew.categories,
};

const crewAccess = auth(["crew_manager"]);
const crewMemberFields = {
  id: crewMember.id,
  firstName: crewMember.firstName,
  lastName: crewMember.lastName,
  alias: crewMember.alias,
  instagram: crewMember.instagram,
  under16: crewMember.under16,
};

async function writeCrewRegistration<T>(query: PromiseLike<T>) {
  try {
    return await query;
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    if (
      (error instanceof Error && error.message.includes("crew_u16_ineligible")) ||
      (cause instanceof Error && cause.message.includes("crew_u16_ineligible"))
    ) {
      throw new APIError("CONFLICT", {
        code: "CREW_U16_INELIGIBLE",
        message: u16CrewEligibilityMessage,
      });
    }
    throw error;
  }
}

export function crewAuthPlugin(db: Db) {
  const memberCount = db.$count(crewMember, eq(crewMember.crewId, crew.id));

  function managedCrewCount(managerId: string) {
    return db.$count(crew, crewScope(managerId));
  }

  function managedDraftCrew(slug: string, managerId: string) {
    return and(eq(crew.slug, slug), crewScope(managerId), eq(crew.status, "draft"));
  }

  function managedDraftCrewMember(id: string, slug: string, managerId: string) {
    const managedCrew = db
      .select({ slug: crew.slug })
      .from(crew)
      .where(and(eq(crew.id, crewMember.crewId), managedDraftCrew(slug, managerId)));
    return and(eq(crewMember.id, id), exists(managedCrew));
  }

  async function rejectCrewMemberMutation(
    slug: string,
    managerId: string,
    action: "add" | "update" | "delete",
  ): Promise<never> {
    const [existing] = await db
      .select({ status: crew.status })
      .from(crew)
      .where(and(eq(crew.slug, slug), crewScope(managerId)));
    if (existing?.status === "submitted") {
      throw new APIError("CONFLICT", {
        code: "CREW_LINEUP_LOCKED",
        message: "Withdraw your registration to edit your lineup.",
      });
    }
    if (existing && action === "add") {
      throw new APIError("CONFLICT", {
        code: "CREW_FULL",
        message: `A crew can have at most ${maxCrewMembers} members.`,
      });
    }
    throw new APIError("NOT_FOUND");
  }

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
            .select({
              id: crew.id,
              slug: crew.slug,
              name: crew.name,
              status: crew.status,
              categories: crew.categories,
              memberCount,
            })
            .from(crew)
            .where(crewScope(ctx.context.crewManagerId))
            .orderBy(asc(crew.name));
          return ctx.json(
            { manager: ctx.context.crewManager, crews },
            { headers: { "Cache-Control": "private, no-store" } },
          );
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
          const managerId = ctx.context.crewManagerId;
          const scope = and(eq(crew.slug, ctx.query.slug), crewScope(managerId));
          const [[details], members] = await db.batch([
            db
              .select({
                id: crew.id,
                ...crewDetails,
                managedCrewCount: managedCrewCount(managerId),
              })
              .from(crew)
              .where(scope),
            db
              .select(crewMemberFields)
              .from(crewMember)
              .innerJoin(crew, eq(crewMember.crewId, crew.id))
              .where(scope)
              // Keep members in insertion order when IDs are random.
              .orderBy(asc(sql`${crewMember}.rowid`)),
          ]);
          if (!details) throw new APIError("NOT_FOUND");
          return ctx.json(
            { crew: details, members },
            { headers: { "Cache-Control": "private, no-store" } },
          );
        },
      ),
      deleteCrew: createAuthEndpoint(
        "/delete-crew",
        {
          method: "POST",
          body: deleteCrewInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const managerId = ctx.context.crewManagerId;
          const scope = and(eq(crew.id, ctx.body.id), crewScope(managerId));
          const [deleted] = await db
            .delete(crew)
            .where(and(scope, gt(managedCrewCount(managerId), 1)))
            .returning({ id: crew.id });
          if (!deleted) {
            const [existing] = await db.select({ id: crew.id }).from(crew).where(scope);
            if (!existing) throw new APIError("NOT_FOUND");
            throw new APIError("CONFLICT", { message: "You must keep at least one crew." });
          }
          return ctx.json({ deleted: true as const });
        },
      ),
      addCrewMember: createAuthEndpoint(
        "/add-crew-member",
        {
          method: "POST",
          body: addCrewMemberInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const { slug, firstName, lastName, alias, instagram, under16 } = ctx.body;
          const managerId = ctx.context.crewManagerId;
          const [member] = await writeCrewRegistration(
            db
              .insert(crewMember)
              .select(
                db
                  .select({
                    id: sql`${createId()}`.as("id"),
                    crewId: crew.id,
                    firstName: sql`${firstName}`.as("first_name"),
                    lastName: sql`${lastName}`.as("last_name"),
                    alias: sql`${alias || null}`.as("alias"),
                    instagram: sql`${instagram || null}`.as("instagram"),
                    under16: sql`${under16 ? 1 : 0}`.as("under_16"),
                  })
                  .from(crew)
                  .where(and(managedDraftCrew(slug, managerId), lt(memberCount, maxCrewMembers))),
              )
              .returning({ id: crewMember.id }),
          );
          if (!member) return rejectCrewMemberMutation(slug, managerId, "add");
          return ctx.json(member);
        },
      ),
      updateCrewMember: createAuthEndpoint(
        "/update-crew-member",
        {
          method: "POST",
          body: updateCrewMemberInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const { id, slug, firstName, lastName, alias, instagram, under16 } = ctx.body;
          const managerId = ctx.context.crewManagerId;
          const [member] = await writeCrewRegistration(
            db
              .update(crewMember)
              .set({
                firstName,
                lastName,
                alias: alias || null,
                instagram: instagram || null,
                under16,
              })
              .where(managedDraftCrewMember(id, slug, managerId))
              .returning({ id: crewMember.id }),
          );
          if (!member) return rejectCrewMemberMutation(slug, managerId, "update");
          return ctx.json(member);
        },
      ),
      deleteCrewMember: createAuthEndpoint(
        "/delete-crew-member",
        {
          method: "POST",
          body: deleteCrewMemberInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const { slug, id } = ctx.body;
          const managerId = ctx.context.crewManagerId;
          const [member] = await writeCrewRegistration(
            db
              .delete(crewMember)
              .where(managedDraftCrewMember(id, slug, managerId))
              .returning({ id: crewMember.id }),
          );
          if (!member) return rejectCrewMemberMutation(slug, managerId, "delete");
          return ctx.json(member);
        },
      ),
      finalizeCrew: createAuthEndpoint(
        "/finalize-crew",
        {
          method: "POST",
          body: finalizeCrewInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const { slug, categories } = ctx.body;
          const scope = and(eq(crew.slug, slug), crewScope(ctx.context.crewManagerId));
          const [submitted] = await writeCrewRegistration(
            db
              .update(crew)
              .set({ status: "submitted", categories })
              .where(
                and(
                  scope,
                  eq(crew.status, "draft"),
                  sql`json_array_length(${crew.categories}) = 0`,
                  between(memberCount, minCrewMembers, maxCrewMembers),
                ),
              )
              .returning({ id: crew.id, name: crew.name, status: crew.status }),
          );
          if (submitted) {
            try {
              const baseURL = ctx.context.baseURL;
              await sendEmail({
                to: ctx.context.crewManager.email,
                email: {
                  template: "crew-registration-confirmation",
                  args: {
                    crewName: submitted.name,
                    categories,
                    crewsUrl: new URL("/2027/crews", baseURL).href,
                    manageUrl: new URL(`/manager/crew/${submitted.id}`, baseURL).href,
                  },
                },
              });
            } catch {
              console.error("Failed to send crew registration confirmation", submitted.id);
            }
            return ctx.json({ status: submitted.status });
          }

          const [existing] = await db
            .select({ status: crew.status, categories: crew.categories })
            .from(crew)
            .where(scope);
          if (!existing) throw new APIError("NOT_FOUND");
          if (existing.status === "submitted" && existing.categories.length === 0) {
            throw new APIError("CONFLICT", {
              message: "Withdraw your registration to choose categories.",
            });
          }
          if (existing.categories.length === 0) {
            throw new APIError("CONFLICT", { message: crewSizeRequirement });
          }
          if (
            existing.categories.length === categories.length &&
            categories.every((category) => existing.categories.includes(category))
          ) {
            return ctx.json({ status: existing.status });
          }
          throw new APIError("CONFLICT", {
            message: "Your crew already has registered categories.",
          });
        },
      ),
      reopenCrew: createAuthEndpoint(
        "/reopen-crew",
        {
          method: "POST",
          body: reopenCrewInput,
          requireHeaders: true,
          use: [formCsrfMiddleware, crewAccess],
        },
        async (ctx) => {
          const scope = and(eq(crew.slug, ctx.body.slug), crewScope(ctx.context.crewManagerId));
          const [reopened] = await db
            .update(crew)
            .set({ status: "draft", categories: [] })
            .where(and(scope, eq(crew.status, "submitted")))
            .returning({ status: crew.status });
          if (!reopened) {
            const [existing] = await db.select({ slug: crew.slug }).from(crew).where(scope);
            if (!existing) throw new APIError("NOT_FOUND");
          }
          return ctx.json({ status: "draft" as const });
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
