import { APIError, createAuthEndpoint, formCsrfMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { and, eq, exists, isNull } from "drizzle-orm";
import type { z } from "zod";

import {
  crewSlugForName,
  requestCrewCodeInput,
  verifyCrewCodeInput,
} from "@/src/features/crew/crew-validation";
import {
  requestCrewCode,
  verifyCrewCode,
} from "@/src/features/crew/verify-manager-email/crew-email-code.server";
import { user } from "@/src/lib/db/auth-schema";
import type { Db } from "@/src/lib/db/db.server";
import { createId } from "@/src/lib/db/id";
import { crew } from "@/src/lib/db/schema";
import { sendEmail } from "@/src/lib/email/email.server";

type Registration = NonNullable<z.output<typeof verifyCrewCodeInput>["registration"]>;

const crewAccountRequired = {
  code: "CREW_ACCOUNT_REQUIRED",
  message: "No crew account exists for this email. Register to get started.",
};

const crewAccountExists = {
  code: "CREW_ACCOUNT_EXISTS",
  message: "This email already has a crew manager account. Sign in to continue.",
};

async function registerVerifiedCrew(db: Db, email: string, registration: Registration) {
  const id = createId();
  const slug = crewSlugForName(registration.name);
  const now = new Date();
  const legacyOwner = db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.id, crew.managerId), eq(user.emailVerified, false)));

  try {
    // The account, any superseded legacy placeholder, and the new crew change together.
    await db.batch([
      db.insert(user).values({
        id,
        email,
        name: registration.managerName,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      }),
      db
        .delete(crew)
        .where(
          and(
            eq(crew.slug, slug),
            isNull(crew.city),
            isNull(crew.country),
            isNull(crew.instagram),
            isNull(crew.bio),
            exists(legacyOwner),
          ),
        ),
      db.insert(crew).values({ slug, name: registration.name, managerId: id }),
    ]);
    return slug;
  } catch (error) {
    const [manager] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
    if (manager) throw new APIError("CONFLICT", crewAccountExists);

    const [existing] = await db.select({ slug: crew.slug }).from(crew).where(eq(crew.slug, slug));
    if (existing) {
      throw new APIError("CONFLICT", {
        code: "CREW_NAME_TAKEN",
        message:
          "A crew with that name is already registered. If it's your crew, ask its manager to update it.",
      });
    }
    throw error;
  }
}

export function crewVerificationPlugin(db: Db) {
  return {
    id: "crew-email-verification",
    endpoints: {
      requestCrewCode: createAuthEndpoint(
        "/request-crew-code",
        {
          method: "POST",
          body: requestCrewCodeInput,
          requireHeaders: true,
          use: [formCsrfMiddleware],
        },
        async (ctx) => {
          const { email, purpose } = ctx.body;
          const manager = await ctx.context.internalAdapter.findUserByEmail(email);
          if (purpose === "sign-in" && !manager) {
            throw new APIError("NOT_FOUND", crewAccountRequired);
          }
          if (purpose === "register" && manager) {
            throw new APIError("CONFLICT", crewAccountExists);
          }
          const otp = await requestCrewCode(db, ctx.context.secret, email);
          if (otp) {
            try {
              await sendEmail({ to: email, email: { template: "crew-sign-in", args: { otp } } });
            } catch (error) {
              const smtpCode =
                error instanceof Error &&
                "code" in error &&
                typeof error.code === "string" &&
                /^E[A-Z]{2,24}$/.test(error.code)
                  ? error.code
                  : "unknown";
              const smtpResponseCode =
                error instanceof Error &&
                "responseCode" in error &&
                typeof error.responseCode === "number" &&
                Number.isInteger(error.responseCode) &&
                error.responseCode >= 400 &&
                error.responseCode < 600
                  ? error.responseCode
                  : undefined;
              ctx.context.logger.error("Could not deliver a code to sign in.", {
                smtpCode,
                smtpResponseCode,
              });
            }
          }
          return ctx.json({ accepted: true });
        },
      ),
      verifyCrewCode: createAuthEndpoint(
        "/verify-crew-code",
        {
          method: "POST",
          body: verifyCrewCodeInput,
          requireHeaders: true,
          use: [formCsrfMiddleware],
        },
        async (ctx) => {
          const { email, otp, registration } = ctx.body;
          if (!(await verifyCrewCode(db, ctx.context.secret, email, otp))) {
            throw new APIError("BAD_REQUEST", {
              message: "That code could not be verified. Check it or request a new one.",
            });
          }

          const adapter = ctx.context.internalAdapter;
          let manager = (await adapter.findUserByEmail(email))?.user;
          let slug: string | null = null;
          if (registration) {
            if (manager) throw new APIError("CONFLICT", crewAccountExists);
            slug = await registerVerifiedCrew(db, email, registration);
            manager = (await adapter.findUserByEmail(email))?.user;
          }
          if (!manager) {
            throw new APIError("NOT_FOUND", crewAccountRequired);
          }
          if (!manager.emailVerified) {
            manager = await adapter.updateUser(manager.id, { emailVerified: true });
          }
          const session = await adapter.createSession(manager.id);
          if (!session) throw new APIError("INTERNAL_SERVER_ERROR");
          await setSessionCookie(ctx, { session, user: manager });

          return ctx.json({ slug });
        },
      ),
    },
  };
}
