import { APIError, isAPIError } from "better-auth/api";
import { and, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { z } from "zod";

import type {
  createAdminCrewInput,
  saveAdminCrewInput,
} from "@/src/features/crew/admin-crews/admin-crew-validation";
import {
  crewFullMessage,
  crewSizeRequirement,
  isCrewSizeEligible,
  maxCrewMembers,
  maxManagedCrews,
} from "@/src/features/crew/crew-limits";
import {
  isDatabaseRejection,
  sendRegistrationConfirmation,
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
async function writeTogether(
  db: Db,
  id: string,
  account: Statement | undefined,
  writeCrew: Statement,
  lineup: Statement[],
) {
  try {
    // Read the saved owner in the same batch so a deleted crew cannot report success.
    const saved = db
      .select({ email: user.email })
      .from(crew)
      .innerJoin(user, eq(user.id, crew.managerId))
      .where(eq(crew.id, id));
    const [owner] = account
      ? (await writeCrewRegistration(db.batch([account, writeCrew, saved, ...lineup])))[2]
      : (await writeCrewRegistration(db.batch([writeCrew, saved, ...lineup])))[1];
    if (!owner) throw new APIError("NOT_FOUND");
    return owner.email;
  } catch (error) {
    if (isDatabaseRejection(error, "FOREIGN KEY constraint failed"))
      throw new APIError("NOT_FOUND");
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

export async function resolveManager(db: Db, manager: ManagerAssignment, crewId?: string) {
  if (manager.type === "existing") {
    const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.id, manager.id));
    if (!existing) {
      throw new APIError("CONFLICT", {
        message: "That manager no longer exists. Choose another manager.",
      });
    }
    return { id: existing.id, account: undefined };
  }

  const id = createId();
  const now = new Date();
  const insert = db.insert(user);
  // On transfer the conditional insert prevents an orphaned account if the crew was deleted.
  const account = crewId
    ? insert.select(
        db
          .select({
            id: sql`${id}`.as("id"),
            name: sql`${manager.name}`.as("name"),
            email: sql`${manager.email}`.as("email"),
            emailVerified: sql`1`.as("email_verified"),
            role: sql`'crew_manager'`.as("role"),
            image: sql`null`.as("image"),
            createdAt: sql`${now.getTime()}`.as("created_at"),
            updatedAt: sql`${now.getTime()}`.as("updated_at"),
          })
          .from(crew)
          .where(eq(crew.id, crewId)),
      )
    : insert.values({
        id,
        name: manager.name,
        email: manager.email,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      });
  return { id, account };
}

export function toCrewDetails(
  input: z.output<typeof createAdminCrewInput | typeof saveAdminCrewInput>,
) {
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
export async function writeLineup(
  db: Db,
  id: string,
  input: Pick<z.output<typeof saveAdminCrewInput>, "name" | "members" | "categories">,
  {
    account,
    writeCrew,
    notify,
    currentMemberCount = 0,
    removedMemberIds = [],
  }: {
    account?: Statement;
    writeCrew: Statement;
    notify: boolean;
    currentMemberCount?: number;
    removedMemberIds?: string[];
  },
) {
  const { name, members, categories } = input;
  // Existing members omitted from the editor stay on the crew unless explicitly removed.
  const additions = members.filter((member) => !member.id).length;
  const finalCount = currentMemberCount - removedMemberIds.length + additions;
  if (finalCount > maxCrewMembers) throw new APIError("CONFLICT", { message: crewFullMessage });
  if (categories.length && !isCrewSizeEligible(finalCount)) {
    throw new APIError("CONFLICT", { message: crewSizeRequirement });
  }

  const statements: Statement[] = removedMemberIds.map((memberId) =>
    db.delete(crewMember).where(and(eq(crewMember.id, memberId), eq(crewMember.crewId, id))),
  );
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
  if (categories.length) {
    statements.push(
      db.update(crew).set({ categories, status: "submitted" }).where(eq(crew.id, id)),
    );
  }
  const email = await writeTogether(db, id, account, writeCrew, statements);
  if (notify && categories.length) {
    await sendRegistrationConfirmation({
      to: email,
      crew: { id, name },
      categories,
      baseURL: process.env.BETTER_AUTH_URL,
    });
  }
}
