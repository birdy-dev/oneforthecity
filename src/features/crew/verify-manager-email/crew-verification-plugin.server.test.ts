import { betterAuth } from "better-auth";
import { drizzle } from "drizzle-orm/d1";
import { beforeEach, expect, it, vi } from "vite-plus/test";

import { crewVerificationPlugin } from "@/src/features/crew/verify-manager-email/crew-verification-plugin.server";
import * as schema from "@/src/lib/db/schema";

const { reserveCode, sendEmail, verifyCode } = vi.hoisted(() => ({
  reserveCode: vi.fn(async () => "123456"),
  sendEmail: vi.fn(async () => undefined),
  verifyCode: vi.fn(async () => true),
}));

vi.mock("@/src/features/crew/verify-manager-email/crew-email-code.server", () => ({
  requestCrewCode: reserveCode,
  verifyCrewCode: verifyCode,
}));
vi.mock("@/src/lib/email/email.server", () => ({ sendEmail }));

const baseURL = "http://localhost:3000";
const email = "manager@example.com";
const auth = betterAuth({
  baseURL,
  secret: "test-only-secret-that-is-long-enough-for-better-auth",
  telemetry: { enabled: false },
  plugins: [crewVerificationPlugin(drizzle({} as D1Database, { schema }))],
});

function post(path: string, body: Record<string, string | undefined>) {
  return auth.handler(
    new Request(`${baseURL}/api/auth/${path}`, {
      method: "POST",
      headers: { origin: baseURL, "content-type": "application/json" },
      body: JSON.stringify({ email, ...body }),
    }),
  );
}

beforeEach(() => vi.clearAllMocks());

it.each([{ purpose: "sign-in" }, {}])(
  "rejects unknown sign-in emails before issuing a code (%j)",
  async (body) => {
    const response = await post("request-crew-code", body);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      code: "CREW_ACCOUNT_REQUIRED",
      message: "No crew account exists for this email. Register to get started.",
    });
    expect(reserveCode).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  },
);

it("still rejects sign-in verification when there is no account", async () => {
  const response = await post("verify-crew-code", { otp: "123456" });
  expect(response.status).toBe(404);
  expect(response.headers.has("set-cookie")).toBe(false);
});

it("issues a verification code for first-time registration", async () => {
  const response = await post("request-crew-code", { purpose: "register" });
  expect(response.status).toBe(200);
  expect(sendEmail).toHaveBeenCalledExactlyOnceWith({
    to: email,
    email: { template: "crew-sign-in", args: { otp: "123456" } },
  });
});

it("issues a sign-in code for an existing account", async () => {
  const existingEmail = "existing-manager@example.com";
  const { internalAdapter } = await auth.$context;
  await internalAdapter.createUser(
    { email: existingEmail, name: "Crew Manager", emailVerified: true },
    { method: "email-password" },
  );
  const response = await post("request-crew-code", { email: existingEmail, purpose: "sign-in" });
  expect(response.status).toBe(200);
  expect(sendEmail).toHaveBeenCalledOnce();
});
