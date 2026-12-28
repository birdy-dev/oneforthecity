import { APIError } from "better-auth/api";
import { and, between, eq, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import type { CrewCategory } from "@/src/features/crew/crew-categories";
import { u16CrewEligibilityMessage } from "@/src/features/crew/crew-categories";
import {
  crewSizeRequirement,
  maxCrewMembers,
  minCrewMembers,
} from "@/src/features/crew/crew-limits";
import type { Db } from "@/src/lib/db/db.server";
import { crew, crewMember } from "@/src/lib/db/schema";
import { sendEmail } from "@/src/lib/email/email.server";

/** Reports whether D1 rejected a write because of the named trigger or constraint. */
export function isDatabaseRejection(error: unknown, name: string) {
  if (!(error instanceof Error)) return false;
  return (
    error.message.includes(name) ||
    (error.cause instanceof Error && error.cause.message.includes(name))
  );
}

export async function writeCrewRegistration<T>(query: PromiseLike<T>) {
  try {
    return await query;
  } catch (error) {
    if (isDatabaseRejection(error, "crew_u16_ineligible")) {
      throw new APIError("CONFLICT", {
        code: "CREW_U16_INELIGIBLE",
        message: u16CrewEligibilityMessage,
      });
    }
    throw error;
  }
}

/** Registers the draft crew in `scope`. `registered` is set only when this call registered it. */
export async function registerCrew(db: Db, scope: SQL | undefined, categories: CrewCategory[]) {
  const memberCount = db.$count(crewMember, eq(crewMember.crewId, crew.id));
  const [registered] = await writeCrewRegistration(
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
      .returning({ id: crew.id, name: crew.name }),
  );
  if (registered) return { status: "submitted", registered } as const;

  const [existing] = await db
    .select({ status: crew.status, categories: crew.categories })
    .from(crew)
    .where(scope);
  if (!existing) throw new APIError("NOT_FOUND");
  if (existing.status === "submitted" && existing.categories.length === 0) {
    throw new APIError("CONFLICT", {
      message: "Withdraw the registration to choose categories.",
    });
  }
  if (existing.categories.length === 0) {
    throw new APIError("CONFLICT", { message: crewSizeRequirement });
  }
  if (
    existing.categories.length === categories.length &&
    categories.every((category) => existing.categories.includes(category))
  ) {
    return { status: existing.status };
  }
  throw new APIError("CONFLICT", {
    message: "This crew already has registered categories.",
  });
}

/** Withdraws the crew in `scope` and clears its categories so it can register again. */
export async function withdrawCrew(db: Db, scope: SQL | undefined) {
  const [withdrawn] = await db
    .update(crew)
    .set({ status: "draft", categories: [] })
    .where(and(scope, eq(crew.status, "submitted")))
    .returning({ status: crew.status });
  if (withdrawn) return;
  const [existing] = await db.select({ slug: crew.slug }).from(crew).where(scope);
  if (!existing) throw new APIError("NOT_FOUND");
}

/** Emails the manager. A delivery failure is logged because the crew is already registered. */
export async function sendRegistrationConfirmation({
  to,
  crew: { id, name },
  categories,
  baseURL,
}: {
  to: string;
  crew: { id: string; name: string };
  categories: CrewCategory[];
  baseURL: string | undefined;
}) {
  try {
    await sendEmail({
      to,
      email: {
        template: "crew-registration-confirmation",
        args: {
          crewName: name,
          categories,
          crewsUrl: new URL("/2027/crews", baseURL).href,
          manageUrl: new URL(`/manager/crew/${id}`, baseURL).href,
        },
      },
    });
  } catch {
    console.error("Failed to send crew registration confirmation", id);
  }
}
