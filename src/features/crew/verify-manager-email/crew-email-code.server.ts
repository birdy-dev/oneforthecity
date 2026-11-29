import { createHmac } from "node:crypto";

import { constantTimeEqual } from "better-auth/crypto";
import { and, eq, gt, lt, lte, or, sql } from "drizzle-orm";

import { crewCodeResendCooldownSeconds } from "@/src/features/crew/crew-validation";
import { crewEmailCode } from "@/src/lib/db/auth-schema";
import type { Db } from "@/src/lib/db/db.server";

const codeLifetimeMs = 5 * 60_000;
const sendCooldownMs = crewCodeResendCooldownSeconds * 1000;
const sendWindowMs = 60 * 60_000;
const maxSends = 5;
const maxAttempts = 3;

function emailKeyFor(secret: string, email: string) {
  return createHmac("sha256", secret).update("crew-email:").update(email).digest("hex");
}

// Derive the same code for a resend without storing a recoverable code in D1.
function codeFor(secret: string, emailKey: string, nonce: string) {
  const digest = createHmac("sha256", secret)
    .update("crew-code:")
    .update(emailKey)
    .update(nonce)
    .digest();
  return String(digest.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

export async function requestCrewCode(db: Db, secret: string, email: string) {
  const now = Date.now();
  const nonce = crypto.randomUUID();
  const emailKey = emailKeyFor(secret, email);
  const windowStart = now - sendWindowMs;
  const newWindow = lte(crewEmailCode.windowStartedAt, windowStart);
  const newCode = or(lte(crewEmailCode.expiresAt, now), eq(crewEmailCode.consumed, true));

  const [[reserved]] = await db.batch([
    db
      .insert(crewEmailCode)
      .values({
        emailKey,
        nonce,
        expiresAt: now + codeLifetimeMs,
        attempts: 0,
        consumed: false,
        lastSentAt: now,
        windowStartedAt: now,
        sendCount: 1,
      })
      .onConflictDoUpdate({
        target: crewEmailCode.emailKey,
        set: {
          nonce: sql`CASE WHEN ${newCode} THEN ${nonce} ELSE ${crewEmailCode.nonce} END`,
          expiresAt: sql`CASE WHEN ${newCode} THEN ${now + codeLifetimeMs} ELSE ${crewEmailCode.expiresAt} END`,
          attempts: sql`CASE WHEN ${newCode} THEN 0 ELSE ${crewEmailCode.attempts} END`,
          consumed: false,
          lastSentAt: now,
          windowStartedAt: sql`CASE WHEN ${newWindow} THEN ${now} ELSE ${crewEmailCode.windowStartedAt} END`,
          sendCount: sql`CASE WHEN ${newWindow} THEN 1 ELSE ${crewEmailCode.sendCount} + 1 END`,
        },
        setWhere: and(
          lte(crewEmailCode.lastSentAt, now - sendCooldownMs),
          or(newWindow, lt(crewEmailCode.sendCount, maxSends)),
          or(newCode, lt(crewEmailCode.attempts, maxAttempts)),
        ),
      })
      .returning({ nonce: crewEmailCode.nonce }),
    db
      .delete(crewEmailCode)
      .where(
        and(
          lte(crewEmailCode.windowStartedAt, windowStart),
          lte(crewEmailCode.expiresAt, now),
          lte(crewEmailCode.lastSentAt, now - sendCooldownMs),
        ),
      ),
  ]);
  return reserved ? codeFor(secret, emailKey, reserved.nonce) : undefined;
}

export async function verifyCrewCode(db: Db, secret: string, email: string, otp: string) {
  const now = Date.now();
  const emailKey = emailKeyFor(secret, email);
  const activeCode = and(
    eq(crewEmailCode.emailKey, emailKey),
    eq(crewEmailCode.consumed, false),
    gt(crewEmailCode.expiresAt, now),
    lt(crewEmailCode.attempts, maxAttempts),
  );
  const [active] = await db
    .select({ nonce: crewEmailCode.nonce })
    .from(crewEmailCode)
    .where(activeCode);
  if (!active) return false;

  const matches = constantTimeEqual(codeFor(secret, emailKey, active.nonce), otp);
  // Both failed guesses and successful use are recorded atomically for this code.
  const [attempt] = await db
    .update(crewEmailCode)
    .set({ attempts: sql`${crewEmailCode.attempts} + 1`, consumed: matches })
    .where(and(activeCode, eq(crewEmailCode.nonce, active.nonce)))
    .returning({ consumed: crewEmailCode.consumed });
  return attempt?.consumed === true;
}
