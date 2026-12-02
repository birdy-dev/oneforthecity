import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { getRequest } from "@tanstack/react-start/server";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins/username";
import { and, eq, exists } from "drizzle-orm";

import * as schema from "@/src/lib/db/admin-auth-schema";
import { rateLimit, verification } from "@/src/lib/db/auth-schema";
import { getDb } from "@/src/lib/db/db.server";
import { createId } from "@/src/lib/db/id";

const adminAuthPath = "/api/admin-auth";
const adminId = "staffadmin000001";

function readAdminCredentials() {
  const { ADMIN_USERNAME: name, ADMIN_PASSWORD: password } = process.env;
  if (!name || !/^[a-zA-Z0-9_.]{3,30}$/.test(name)) return null;
  if (!password || password.length < 8 || password.length > 128) return null;
  return { username: name.toLowerCase(), password };
}

function createAdminAuth() {
  const { BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: baseURL } = process.env;
  if (!secret || !baseURL) {
    throw new Error("Admin authentication requires BETTER_AUTH_SECRET and BETTER_AUTH_URL.");
  }

  return betterAuth({
    appName: "One for the City Admin",
    baseURL,
    basePath: adminAuthPath,
    secret,
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema: { ...schema, rateLimit, verification },
    }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    session: { expiresIn: 60 * 60 * 12, disableSessionRefresh: true },
    advanced: {
      cookiePrefix: "oftc_admin",
      database: { generateId: createId },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    telemetry: { enabled: false },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: { "/sign-in/username": { window: 60, max: 10 } },
    },
    plugins: [username({ displayUsername: false })],
  });
}

let auth: ReturnType<typeof createAdminAuth> | undefined;
let provisioned = false;

function getAdminAuth() {
  return (auth ??= createAdminAuth());
}

async function provisionAdmin(credentials: NonNullable<ReturnType<typeof readAdminCredentials>>) {
  const db = getDb();
  const { user, account, session } = schema;
  const [current] = await db
    .select({ username: user.username, password: account.password })
    .from(user)
    .innerJoin(account, eq(account.userId, user.id))
    .where(eq(user.id, adminId));

  const { password } = await getAdminAuth().$context;
  if (
    current?.username === credentials.username &&
    (await password.verify({ hash: current.password, password: credentials.password }))
  ) {
    return;
  }

  const hash = await password.hash(credentials.password);
  const now = new Date();
  if (!current) {
    await db.batch([
      db
        .insert(user)
        .values({
          id: adminId,
          username: credentials.username,
          name: "Admin",
          email: "admin@staff.invalid",
          emailVerified: false,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: user.id }),
      db
        .insert(account)
        .values({
          userId: adminId,
          accountId: adminId,
          providerId: "credential",
          password: hash,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: account.userId }),
    ]);
    return;
  }

  // Match the previous hash so another Worker applying the same rotation cannot revoke newer sessions.
  const previousAccount = and(eq(account.userId, adminId), eq(account.password, current.password));
  const previousCredential = exists(
    db.select({ id: account.id }).from(account).where(previousAccount),
  );
  await db.batch([
    db.delete(session).where(and(eq(session.userId, adminId), previousCredential)),
    db
      .update(user)
      .set({ username: credentials.username, updatedAt: now })
      .where(and(eq(user.id, adminId), previousCredential)),
    db.update(account).set({ password: hash, updatedAt: now }).where(previousAccount),
  ]);
}

export async function hasAdminAccess(request = getRequest()) {
  if (!readAdminCredentials()) return false;
  const session = await getAdminAuth().api.getSession({ headers: request.headers });
  return session?.user.id === adminId;
}

export async function requireAdminAuth() {
  if (!(await hasAdminAccess())) {
    throw new Error("Admin authentication required.");
  }
}

export async function handleAdminSignIn(request: Request, username: string, password: string) {
  const credentials = readAdminCredentials();
  if (!credentials) return new Response("Admin credentials are not configured.", { status: 503 });

  if (!provisioned) {
    await provisionAdmin(credentials);
    provisioned = true;
  }

  return handleAdminAuthRequest(request, "/sign-in/username", { username, password });
}

export function handleAdminSignOut(request: Request) {
  return handleAdminAuthRequest(request, "/sign-out", {});
}

function handleAdminAuthRequest(request: Request, path: string, body: Record<string, string>) {
  const url = new URL(adminAuthPath + path, request.url);
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.set("content-type", "application/json");
  return getAdminAuth().handler(
    new Request(url, { method: "POST", headers, body: JSON.stringify(body) }),
  );
}
