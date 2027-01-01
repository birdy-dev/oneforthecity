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
import { user } from "@/src/lib/db/auth-schema";
import type { Db } from "@/src/lib/db/db.server";
import { crew, crewMember } from "@/src/lib/db/schema";
import { sendEmail } from "@/src/lib/email/email.server";

export function isDatabaseRejection(error: unknown, name: string) {
  if (!(error instanceof Error)) return false;
  return (
    error.message.includes(name) ||
    (error.cause instanceof Error && error.cause.message.includes(name))
  );
}

export async function withU16EligibilityCheck<T>(query: PromiseLike<T>) {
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

export async function registerCrew(
  db: Db,
  scope: SQL | undefined,
  categories: CrewCategory[],
  baseURL = process.env.BETTER_AUTH_URL,
) {
  if (!scope) throw new APIError("NOT_FOUND");
  const memberCount = db.$count(crewMember, eq(crewMember.crewId, crew.id));
  const [registered] = await withU16EligibilityCheck(
    db
      .update(crew)
      .set({ categories, status: "submitted" })
      .where(
        and(
          scope,
          sql`json_array_length(${crew.categories}) = 0`,
          between(memberCount, minCrewMembers, maxCrewMembers),
        ),
      )
      .returning({
        id: crew.id,
        name: crew.name,
        slug: crew.slug,
        email: sql<string>`(select ${user.email} from ${user} where ${user.id} = ${crew.managerId})`,
      }),
  );
  if (registered) {
    await sendRegistrationEmails({
      to: registered.email,
      crew: registered,
      categories,
      baseURL,
    });
    return;
  }

  const [existing] = await db
    .select({ status: crew.status, categories: crew.categories })
    .from(crew)
    .where(scope);
  if (!existing) throw new APIError("NOT_FOUND");
  if (!existing.categories.length) {
    throw new APIError("CONFLICT", { message: crewSizeRequirement });
  }
  if (
    existing.status === "submitted" &&
    existing.categories.length === categories.length &&
    categories.every((category) => existing.categories.includes(category))
  ) {
    return;
  }
  throw new APIError("CONFLICT", {
    message: "This crew already has registered categories.",
  });
}

export async function withdrawCrew(db: Db, scope: SQL | undefined) {
  if (!scope) throw new APIError("NOT_FOUND");
  const [withdrawn] = await db
    .update(crew)
    .set({ status: "draft", categories: [] })
    .where(and(scope, eq(crew.status, "submitted")))
    .returning({ status: crew.status });
  if (withdrawn) return;
  const [existing] = await db.select({ slug: crew.slug }).from(crew).where(scope);
  if (!existing) throw new APIError("NOT_FOUND");
}

export async function sendRegistrationEmails({
  to,
  crew: { id, name, slug },
  categories,
  baseURL,
}: {
  to: string;
  crew: { id: string; name: string; slug: string };
  categories: CrewCategory[];
  baseURL: string | undefined;
}) {
  async function sendConfirmation() {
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
  }

  async function sendNotification() {
    await sendEmail({
      to: "contact@oneforthecity.com",
      email: {
        template: "crew-registration-notification",
        args: {
          crewName: name,
          categories,
          adminUrl: new URL(`/admin/crews/${slug}`, baseURL).href,
        },
      },
    });
  }

  const [confirmation, notification] = await Promise.allSettled([
    sendConfirmation(),
    sendNotification(),
  ]);
  if (confirmation.status === "rejected") {
    console.error("Failed to send crew registration confirmation", id);
  }
  if (notification.status === "rejected") {
    console.error("Failed to send crew registration notification", id);
  }
}
