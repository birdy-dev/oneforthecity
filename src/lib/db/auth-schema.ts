import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { idCheck, primaryId } from "@/src/lib/db/id";

export const authRoles = ["crew_manager"] as const;

export const user = sqliteTable(
  "user",
  {
    id: primaryId(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
    role: text("role", { enum: authRoles }).notNull().default("crew_manager"),
    image: text("image"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check("user_role_check", sql`${table.role} = 'crew_manager'`),
    idCheck("user", table.id),
  ],
);

export const session = sqliteTable(
  "session",
  {
    id: primaryId(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId), idCheck("session", table.id)],
);

export const account = sqliteTable(
  "account",
  {
    id: primaryId(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId), idCheck("account", table.id)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: primaryId(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("verification_identifier_idx").on(table.identifier),
    idCheck("verification", table.id),
  ],
);

export const rateLimit = sqliteTable(
  "rate_limit",
  {
    id: primaryId(),
    key: text("key").notNull().unique(),
    count: integer("count").notNull(),
    lastRequest: integer("last_request").notNull(),
  },
  (table) => [idCheck("rate_limit", table.id)],
);

export const crewEmailCode = sqliteTable(
  "crew_email_code",
  {
    id: primaryId(),
    emailKey: text("email_key").notNull().unique(),
    nonce: text("nonce").notNull(),
    expiresAt: integer("expires_at").notNull(),
    attempts: integer("attempts").notNull(),
    consumed: integer("consumed", { mode: "boolean" }).notNull(),
    lastSentAt: integer("last_sent_at").notNull(),
    windowStartedAt: integer("window_started_at").notNull(),
    sendCount: integer("send_count").notNull(),
  },
  (table) => [
    index("crew_email_code_window_idx").on(table.windowStartedAt),
    idCheck("crew_email_code", table.id),
  ],
);
