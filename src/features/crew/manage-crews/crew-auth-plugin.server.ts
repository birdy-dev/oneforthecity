import { APIError, createAuthEndpoint, formCsrfMiddleware } from "better-auth/api";
import { and, asc, eq, exists, gt, lt, ne, notExists, sql } from "drizzle-orm";
import { z } from "zod";

import { crewFullMessage, maxCrewMembers, maxManagedCrews } from "@/src/features/crew/crew-limits";
import {
  isDatabaseRejection,
  registerCrew,
  sendRegistrationConfirmation,
  withdrawCrew,
  writeCrewRegistration,
} from "@/src/features/crew/crew-registration.server";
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

const crewDetails = {
  revision: crew.revision,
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

export function crewAuthPlugin(db: Db) {
  const memberCount = db.$count(crewMember, eq(crewMember.crewId, crew.id));

  function managedCrewCount(managerId: string) {
    return db.$count(crew, crewScope(managerId));
  }

  function managedDraftCrew(slug: string, managerId: string) {
    return and(eq(crew.slug, slug), crewScope(managerId), eq(crew.status, "draft"));
  }

  function managedDraftCrewMember(
    { id, crewId, revision, slug }: z.output<typeof deleteCrewMemberInput>,
    managerId: string,
  ) {
    const managedCrew = db
      .select({ slug: crew.slug })
      .from(crew)
      .where(
        and(
          eq(crew.id, crewMember.crewId),
          eq(crew.id, crewId),
          eq(crew.revision, revision),
          managedDraftCrew(slug, managerId),
        ),
      );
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
        message: crewFullMessage,
      });
    }
    if (existing) throw changedCrew();
    throw new APIError("NOT_FOUND");
  }

  function changedCrew() {
    return new APIError("CONFLICT", {
      message: "This crew changed while you were editing. Refresh the page before editing again.",
    });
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
            if (isDatabaseRejection(error, "crew_manager_limit_reached")) {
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
          const { slug, firstName, lastName, alias, instagram, under16 } = ctx.body;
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
              .where(managedDraftCrewMember(ctx.body, managerId))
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
          const { slug } = ctx.body;
          const managerId = ctx.context.crewManagerId;
          const [member] = await writeCrewRegistration(
            db
              .delete(crewMember)
              .where(managedDraftCrewMember(ctx.body, managerId))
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
          const { status, registered } = await registerCrew(db, scope, categories);
          if (registered) {
            await sendRegistrationConfirmation({
              to: ctx.context.crewManager.email,
              crew: registered,
              categories,
              baseURL: ctx.context.baseURL,
            });
          }
          return ctx.json({ status });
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
          await withdrawCrew(db, scope);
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
          const { slug, crewId, revision, name, city, country, instagram, bio } = ctx.body;
          const nextSlug = crewSlugForName(name);
          const accessibleCrew = and(
            eq(crew.id, crewId),
            eq(crew.slug, slug),
            crewScope(ctx.context.crewManagerId),
          );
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
            .where(and(accessibleCrew, eq(crew.revision, revision), notExists(conflictingCrew)))
            .returning(crewDetails);
          if (!updated) {
            const [existing] = await db
              .select({ revision: crew.revision })
              .from(crew)
              .where(accessibleCrew);
            if (!existing) throw new APIError("NOT_FOUND");
            if (existing.revision !== revision) throw changedCrew();
            throw new APIError("CONFLICT", { message: "That crew name is already taken." });
          }
          return ctx.json({ crew: updated });
        },
      ),
    },
  };
}
