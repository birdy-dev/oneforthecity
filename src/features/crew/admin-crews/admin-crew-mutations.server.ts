import { APIError, isAPIError } from "better-auth/api";
import { and, asc, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { z } from "zod";

import type {
  copyAdminCrewInput,
  createAdminCrewInput,
  registerAdminCrewInput,
  saveAdminCrewInput,
} from "@/src/features/crew/admin-crews/admin-crew-validation";
import type { CrewCategory } from "@/src/features/crew/crew-categories";
import {
  crewFullMessage,
  crewSizeRequirement,
  maxCrewMembers,
  maxManagedCrews,
  minCrewMembers,
} from "@/src/features/crew/crew-limits";
import {
  isDatabaseRejection,
  registerCrew,
  sendRegistrationConfirmation,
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

const registrationChanged =
  "This crew's registration changed while you were editing. Close the editor and open it again to see the latest version.";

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
    // Signing in still requires a code sent to this address. An unverified owner would mark the
    // crew as a legacy placeholder, which public registration may replace.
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

function rejectFullCrew(memberCount: number) {
  if (memberCount > maxCrewMembers) throw new APIError("CONFLICT", { message: crewFullMessage });
}

/** Registers a crew after its lineup was written in the same transaction. */
function submitCrew(db: Db, id: string, categories: CrewCategory[]) {
  const memberCount = db.$count(crewMember, eq(crewMember.crewId, crew.id));
  return db
    .update(crew)
    .set({
      categories,
      // `crew_status_check` rejects 'ineligible' and rolls everything back.
      status: sql`CASE WHEN ${memberCount} BETWEEN ${minCrewMembers} AND ${maxCrewMembers} THEN 'submitted' ELSE 'ineligible' END`,
    })
    .where(eq(crew.id, id));
}

/** Creates the crew with its lineup, and registers it when it has categories. */
export async function createAdminCrew(db: Db, input: z.output<typeof createAdminCrewInput>) {
  const { name, categories, members } = input;
  rejectFullCrew(members.length);
  const id = createId();
  const details = toCrewDetails(input);
  const owner = await resolveManager(db, input.manager);
  const statements: Statement[] = [
    ...owner.statements,
    db.insert(crew).values({ ...details, id, managerId: owner.id }),
    ...members.map(({ alias, instagram, ...member }) =>
      db
        .insert(crewMember)
        .values({ ...member, alias: alias || null, instagram: instagram || null, crewId: id }),
    ),
  ];
  if (categories.length > 0) statements.push(submitCrew(db, id, categories));

  try {
    await writeTogether(db, statements);
  } catch (error) {
    if (!isDatabaseRejection(error, "crew_status_check")) throw error;
    throw new APIError("CONFLICT", { message: crewSizeRequirement });
  }
  if (categories.length > 0) {
    await sendRegistrationConfirmation({
      to: owner.email,
      crew: { id, name },
      categories,
      baseURL: process.env.BETTER_AUTH_URL,
    });
  }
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
  rejectFullCrew(members.length);

  const { city, country, instagram, bio } = source;
  const slug = crewSlugForName(name);
  const crewId = createId();
  const owner = await resolveManager(db, manager);
  const statements: Statement[] = [
    ...owner.statements,
    db
      .insert(crew)
      .values({ id: crewId, slug, name, city, country, instagram, bio, managerId: owner.id }),
    ...members.map((member) => db.insert(crewMember).values({ ...member, id: createId(), crewId })),
  ];
  await writeTogether(db, statements);
  return { slug };
}

/** Saves the details, categories, manager and lineup together. */
export async function saveAdminCrew(db: Db, input: z.output<typeof saveAdminCrewInput>) {
  const { id, name, categories, members, removedMemberIds } = input;
  const [[existing], currentMembers] = await db.batch([
    db
      .select({
        status: crew.status,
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
  if (existing.status !== input.status) {
    throw new APIError("CONFLICT", { message: registrationChanged });
  }
  if (existing.categories.length > 0 && categories.length === 0) {
    throw new APIError("BAD_REQUEST", {
      message: "Select at least one category, or unregister the crew instead.",
    });
  }
  const currentIds = new Set(currentMembers.map((member) => member.id));
  if (members.some((member) => member.id && !currentIds.has(member.id))) {
    throw new APIError("CONFLICT", {
      message:
        "A member you edited was removed from this crew. Close the editor and open it again to see the latest lineup.",
    });
  }

  const added = members.filter((member) => !member.id).length;
  // Without additions, a crew from before the limit can still be edited and trimmed.
  if (added > 0) {
    const kept = [...currentIds].filter((memberId) => !removedMemberIds.includes(memberId));
    rejectFullCrew(kept.length + added);
  }

  const details = toCrewDetails(input);
  const status = categories.length > 0 ? "submitted" : input.status;
  const owner = input.manager && (await resolveManager(db, input.manager));
  const inCrew = eq(crewMember.crewId, id);
  const statements: Statement[] = [
    ...(owner?.statements ?? []),
    // Clear the categories first so the U16 triggers check the new lineup, not a partial one.
    // `crew_status_check` rejects 'changed' and rolls everything back.
    db
      .update(crew)
      .set({
        ...details,
        managerId: owner?.id,
        categories: [],
        status: sql`CASE WHEN ${crew.status} = ${input.status} THEN 'draft' ELSE 'changed' END`,
      })
      .where(eq(crew.id, id)),
    ...removedMemberIds.map((memberId) =>
      db.delete(crewMember).where(and(eq(crewMember.id, memberId), inCrew)),
    ),
    ...members.map(({ id: memberId, alias, instagram: handle, ...member }) => {
      const values = { ...member, alias: alias || null, instagram: handle || null };
      return memberId
        ? db
            .update(crewMember)
            .set(values)
            .where(and(eq(crewMember.id, memberId), inCrew))
        : db.insert(crewMember).values({ ...values, crewId: id });
    }),
  ];
  if (status === "submitted") {
    statements.push(submitCrew(db, id, categories));
  }

  try {
    await writeTogether(db, statements);
  } catch (error) {
    if (!isDatabaseRejection(error, "crew_status_check")) throw error;
    const [current] = await db.select({ status: crew.status }).from(crew).where(eq(crew.id, id));
    throw new APIError("CONFLICT", {
      message: current?.status === input.status ? crewSizeRequirement : registrationChanged,
    });
  }

  if (existing.categories.length === 0 && categories.length > 0) {
    await sendRegistrationConfirmation({
      to: owner?.email ?? existing.managerEmail,
      crew: { id, name },
      categories,
      baseURL: process.env.BETTER_AUTH_URL,
    });
  }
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
  const { registered } = await registerCrew(db, eq(crew.id, id), categories);
  if (!registered) return;
  const [manager] = await db
    .select({ email: user.email })
    .from(user)
    .innerJoin(crew, eq(crew.managerId, user.id))
    .where(eq(crew.id, id));
  if (!manager) return;
  await sendRegistrationConfirmation({
    to: manager.email,
    crew: registered,
    categories,
    baseURL: process.env.BETTER_AUTH_URL,
  });
}

export async function unregisterAdminCrew(db: Db, id: string) {
  await withdrawCrew(db, eq(crew.id, id));
}
