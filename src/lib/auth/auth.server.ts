import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";

import { managerNameInput } from "@/src/features/crew/crew-validation";
import { crewAuthPlugin } from "@/src/features/crew/manage-crews/crew-auth-plugin.server";
import { crewVerificationPlugin } from "@/src/features/crew/verify-manager-email/crew-verification-plugin.server";
import * as authSchema from "@/src/lib/db/auth-schema";
import { getDb } from "@/src/lib/db/db.server";
import { createId } from "@/src/lib/db/id";

function createAuth() {
  const { BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: baseURL } = process.env;
  if (!secret || !baseURL) {
    throw new Error("Crew authentication requires BETTER_AUTH_SECRET and BETTER_AUTH_URL.");
  }
  const db = getDb();

  return betterAuth({
    appName: "One for the City",
    baseURL,
    secret,
    database: drizzleAdapter(db, { provider: "sqlite", schema: authSchema }),
    user: {
      additionalFields: {
        role: { type: [...authSchema.authRoles], defaultValue: "crew_manager", input: false },
      },
    },
    databaseHooks: {
      user: {
        update: {
          before: async (user) => {
            if (user.name === undefined) return;
            const result = managerNameInput.safeParse(user.name);
            if (!result.success) {
              throw new APIError("BAD_REQUEST", { message: result.error.issues[0].message });
            }
            return { data: { name: result.data } };
          },
        },
      },
    },
    advanced: {
      database: { generateId: createId },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    telemetry: { enabled: false },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/create-crew": { window: 60, max: 5 },
        "/request-crew-code": { window: 60, max: 10 },
        "/verify-crew-code": { window: 60, max: 20 },
      },
    },
    plugins: [crewAuthPlugin(db), crewVerificationPlugin(db)],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getCrewAuth() {
  auth ??= createAuth();
  return auth;
}

export function handleCrewAuthRequest({ request }: { request: Request }) {
  return getCrewAuth().handler(request);
}
