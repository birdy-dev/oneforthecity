import { APIError, isAPIError } from "better-auth/api";
import { and, asc, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { z } from "zod";

import type {
  copyAdminCrewInput,
  createAdminCrewInput,
  registerAdminCrewInput,
  saveAdminCrewInput,
} from "@/src/features/crew/admin-crews/admin-crew-validation";
import { crewFullMessage, maxCrewMembers, maxManagedCrews } from "@/src/features/crew/crew-limits";
import {
  isDatabaseRejection,
  registerCrew,
  sendRegistrationConfirmation,
  submitCrew,
  withdrawCrew,
  writeCrewRegistration,
} from "@/src/features/crew/crew-registration.server";
import { crewSlugForName } from "@/src/features/crew/crew-validation";
import { requireAdminAuth } from "@/src/lib/auth/admin-auth.server";
import { user } from "@/src/lib/db/auth-schema";
import type { Db } from "@/src/lib/db/db.server";
import { getDb } from "@/src/lib/db/db.server";
import { createId } from "@/src/lib/db/id";
import { crew, crewMember } from "@/src/lib/db/schema";

type Statement = BatchItem<"sqlite">;
type ManagerAssignment = z.output<typeof createAdminCrewInput>["manager"];

// Drizzle's insert builder needs a table mapping for the writable view in migration 0004.
const crewEdit = sqliteTable("crew_edit", {
  id: text("id").notNull(),
  revision: integer("revision").notNull(),
});

function changedCrew() {
  return new APIError("CONFLICT", {
    message:
      "This crew changed while you were editing. Reopen the editor to see the latest version.",
  });
}

/** Checks admin access, then turns rejected writes into a result the dialogs can show. */
export async function runAdminCrewMutation<T>(mutate: (db: Db) => Promise<T>) {
  try {
    requireAdminAuth();
  } catch {
    return {
      ok: false,
      status: 401,
      message: "Your admin session expired. Sign in again in another tab, then retry.",
    } as const;
  }
  try {
    return { ok: true, data: await mutate(getDb()) } as const;
  } catch (error) {
    if (!isAPIError(error)) throw error;
    return {
      ok: false,
      status: error.statusCode,
      message:
        error.statusCode === 404
          ? "This crew no longer exists. Refresh the page to see the latest crews."
          : error.body?.message,
    } as const;
  }
}

/** Runs the statements in one transaction: if any of them fails, none of them is saved. */
async function writeTogether(db: Db, statements: Statement[]) {
  try {
    await writeCrewRegistration(db.batch(statements as [Statement, ...Statement[]]));
  } catch (error) {
    if (isDatabaseRejection(error, "crew_missing")) throw new APIError("NOT_FOUND");
    if (isDatabaseRejection(error, "crew_changed")) throw changedCrew();
    if (isDatabaseRejection(error, "crew_full"))
      throw new APIError("CONFLICT", { message: crewFullMessage });
    if (isDatabaseRejection(error, "crew_manager_limit_reached")) {
      throw new APIError("CONFLICT", {
        message: `That manager already has ${maxManagedCrews} crews. Choose another manager.`,
      });
    }
    if (isDatabaseRejection(error, "UNIQUE constraint failed: crew.slug")) {
      throw new APIError("CONFLICT", { message: "That crew name is already taken." });
    }
    if (isDatabaseRejection(error, "UNIQUE constraint failed: user.email")) {
      throw new APIError("CONFLICT", {
        message: "That email already has a crew manager account. Choose it from the manager list.",
      });
    }
    throw error;
  }
}

async function resolveManager(db: Db, manager: ManagerAssignment) {
  if (manager.type === "existing") {
    const [existing] = await db
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(eq(user.id, manager.id));
    if (!existing) {
      throw new APIError("CONFLICT", {
        message: "That manager no longer exists. Choose another manager.",
      });
    }
    return { ...existing, statements: [] };
  }

  const id = createId();
  const now = new Date();
  const createAccount = db.insert(user).values({
    id,
    name: manager.name,
    email: manager.email,
    // Signing in still requires a code sent to this address.
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
  });
  return { id, email: manager.email, statements: [createAccount] };
}

function toCrewDetails(input: z.output<typeof createAdminCrewInput | typeof saveAdminCrewInput>) {
  return {
    slug: crewSlugForName(input.name),
    name: input.name,
    city: input.city || null,
    country: input.country || null,
    instagram: input.instagram || null,
    bio: input.bio || null,
  };
}

/** Write members and registration together. Notify only on a new registration, after commit. */
async function writeLineup(
  db: Db,
  statements: Statement[],
  id: string,
  input: Pick<z.output<typeof saveAdminCrewInput>, "name" | "members" | "categories">,
  notify?: string,
) {
  const { name, members, categories } = input;
  if (members.length > maxCrewMembers) throw new APIError("CONFLICT", { message: crewFullMessage });
  for (const { id: memberId, alias, instagram, ...member } of members) {
    const values = { ...member, alias: alias || null, instagram: instagram || null };
    statements.push(
      memberId
        ? db
            .update(crewMember)
            .set(values)
            .where(and(eq(crewMember.id, memberId), eq(crewMember.crewId, id)))
        : db.insert(crewMember).values({ ...values, crewId: id }),
    );
  }
  if (categories.length) statements.push(submitCrew(db, eq(crew.id, id), categories));
  await writeTogether(db, statements);
  if (notify && categories.length) {
    await sendRegistrationConfirmation({
      to: notify,
      crew: { id, name },
      categories,
      baseURL: process.env.BETTER_AUTH_URL,
    });
  }
}

export async function createAdminCrew(db: Db, input: z.output<typeof createAdminCrewInput>) {
  const id = createId();
  const details = toCrewDetails(input);
  const owner = await resolveManager(db, input.manager);
  await writeLineup(
    db,
    [...owner.statements, db.insert(crew).values({ ...details, id, managerId: owner.id })],
    id,
    input,
    owner.email,
  );
  return { slug: details.slug };
}

/** Copies the details and lineup into a separate draft. Registration is not copied. */
export async function copyAdminCrew(
  db: Db,
  { id, name, manager }: z.output<typeof copyAdminCrewInput>,
) {
  const [[source], members] = await db.batch([
    db.select().from(crew).where(eq(crew.id, id)),
    db
      .select()
      .from(crewMember)
      .where(eq(crewMember.crewId, id))
      .orderBy(asc(sql`rowid`)),
  ]);
  if (!source) throw new APIError("NOT_FOUND");
  return createAdminCrew(db, {
    name,
    manager,
    categories: [],
    city: source.city ?? "",
    country: source.country ?? "",
    instagram: source.instagram ?? "",
    bio: source.bio ?? "",
    members: members.map(({ firstName, lastName, alias, instagram, under16 }) => ({
      firstName,
      lastName,
      alias: alias ?? "",
      instagram: instagram ?? "",
      under16,
    })),
  });
}

/** Saves the details, categories, manager and lineup together. */
export async function saveAdminCrew(db: Db, input: z.output<typeof saveAdminCrewInput>) {
  const { id, revision, categories, members, removedMemberIds } = input;
  const [[existing], currentMembers] = await db.batch([
    db
      .select({
        revision: crew.revision,
        categories: crew.categories,
        // Alias joined columns: D1 batch results are keyed by column name.
        managerEmail: sql<string>`${user.email}`.as("manager_email"),
      })
      .from(crew)
      .innerJoin(user, eq(crew.managerId, user.id))
      .where(eq(crew.id, id)),
    db.select({ id: crewMember.id }).from(crewMember).where(eq(crewMember.crewId, id)),
  ]);
  if (!existing) throw new APIError("NOT_FOUND");
  if (existing.revision !== revision) throw changedCrew();
  if (existing.categories.length > 0 && categories.length === 0) {
    throw new APIError("BAD_REQUEST", {
      message: "Select at least one category, or unregister the crew instead.",
    });
  }
  const currentIds = new Set(currentMembers.map((member) => member.id));
  const requestedIds = [...removedMemberIds, ...members.flatMap(({ id }) => (id ? [id] : []))];
  if (
    new Set(requestedIds).size !== requestedIds.length ||
    requestedIds.some((id) => !currentIds.has(id))
  ) {
    throw new APIError("BAD_REQUEST", {
      message: "Invalid lineup. Reopen the editor and try again.",
    });
  }

  const details = toCrewDetails(input);
  const owner = input.manager && (await resolveManager(db, input.manager));
  const inCrew = eq(crewMember.crewId, id);
  const statements: Statement[] = [
    db.insert(crewEdit).values({ id, revision }),
    ...(owner?.statements ?? []),
    // Clear the categories first so the U16 triggers check the new lineup, not a partial one.
    db
      .update(crew)
      .set({
        ...details,
        managerId: owner?.id,
        categories: [],
        status: "draft",
      })
      .where(eq(crew.id, id)),
    ...removedMemberIds.map((memberId) =>
      db.delete(crewMember).where(and(eq(crewMember.id, memberId), inCrew)),
    ),
  ];
  const notify = existing.categories.length ? undefined : (owner?.email ?? existing.managerEmail);
  await writeLineup(db, statements, id, input, notify);
  return { slug: details.slug };
}

export async function deleteAdminCrew(db: Db, id: string) {
  // Members are deleted with the crew by their foreign key.
  const [deleted] = await db.delete(crew).where(eq(crew.id, id)).returning({ id: crew.id });
  if (!deleted) throw new APIError("NOT_FOUND");
}

export async function registerAdminCrew(
  db: Db,
  { id, categories }: z.output<typeof registerAdminCrewInput>,
) {
  await registerCrew(db, eq(crew.id, id), categories);
}

export async function unregisterAdminCrew(db: Db, id: string) {
  await withdrawCrew(db, eq(crew.id, id));
}
