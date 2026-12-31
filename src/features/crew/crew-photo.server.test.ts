import { readFileSync } from "node:fs";

import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { handleCrewPhoto } from "@/src/features/crew/crew-photo.server";
import { user, rateLimit } from "@/src/lib/db/auth-schema";
import { createId } from "@/src/lib/db/id";
import { crew, crewMember } from "@/src/lib/db/schema";

const { bucket, images, session, admin } = vi.hoisted(() => ({
  bucket: { put: vi.fn(), get: vi.fn(), delete: vi.fn() },
  images: { info: vi.fn(), input: vi.fn(), output: vi.fn() },
  session: vi.fn(),
  admin: vi.fn(),
}));
vi.mock("cloudflare:workers", () => ({ env: { CREW_PHOTOS: bucket, IMAGES: images } }));
vi.mock("@/src/lib/auth/admin-auth.server", () => ({ hasAdminAccess: admin }));
vi.mock("@/src/lib/auth/auth.server", () => ({
  getCrewAuth: () => ({ api: { getSession: session } }),
}));
vi.mock("@/src/lib/db/db.server", () => ({ getDb: () => drizzle(sqlite) }));

const origin = "https://example.test";
const managerId = createId();
const crewId = createId();
const memberId = createId();
const memberKey = `${crewId}/members/${memberId}.webp`;
const migrations = ["0000_store.sql", "0004_crew_photos.sql"]
  .map((file) => readFileSync(new URL(`../../../drizzle/${file}`, import.meta.url), "utf8"))
  .join("\n");
let sqlite: Database.Database;

beforeEach(() => {
  sqlite = new Database(":memory:");
  sqlite.exec(migrations);
  const db = drizzle(sqlite);
  db.insert(user)
    .values({
      id: managerId,
      email: "crew@example.test",
      name: "Taylor",
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .run();
  db.insert(crew)
    .values({ id: crewId, managerId, name: "River City", slug: "river-city", status: "submitted" })
    .run();
  db.insert(crewMember)
    .values({ id: memberId, crewId, firstName: "Kim", lastName: "Taylor", under16: true })
    .run();
  session.mockResolvedValue({ user: { id: managerId, role: "crew_manager", emailVerified: true } });
  images.info.mockResolvedValue({ width: 2160, height: 2160, format: "image/jpeg" });
  images.input.mockReturnValue(images);
  images.output.mockResolvedValue({ response: () => new Response("compressed") });
});

afterEach(() => {
  sqlite.close();
  vi.resetAllMocks();
});

function photo(
  method: string,
  params: { crewId: string; memberId?: string } = { crewId },
  headers: Record<string, string> = {},
) {
  return handleCrewPhoto({
    params,
    request: new Request(`${origin}/photo?size=full`, {
      method,
      headers: { origin, "Content-Length": "3", "Content-Type": "image/jpeg", ...headers },
      body: method === "PUT" ? new Uint8Array([255, 216, 255]) : undefined,
    }),
  });
}

it("checks method, origin, manager ownership and member scope before processing", async () => {
  expect((await photo("HEAD")).status).toBe(405);
  expect((await photo("DELETE", { crewId }, { origin: "https://other.test" })).status).toBe(403);
  expect((await photo("PUT", { crewId, memberId: createId() })).status).toBe(404);
  session.mockResolvedValue({
    user: { id: createId(), role: "crew_manager", emailVerified: true },
  });
  expect((await photo("PUT", { crewId, memberId })).status).toBe(404);
  session.mockResolvedValue({
    user: { id: managerId, role: "crew_manager", emailVerified: false },
  });
  expect((await photo("PUT")).status).toBe(401);
  expect(images.info).not.toHaveBeenCalled();
  expect(bucket.delete).not.toHaveBeenCalled();
});

it("rejects oversized, wrong-format, wrong-size and incompressible photos", async () => {
  expect((await photo("PUT", { crewId }, { "Content-Length": "8000001" })).status).toBe(413);
  expect((await photo("PUT", { crewId }, { "Content-Type": "image/svg+xml" })).status).toBe(415);
  images.info.mockResolvedValueOnce({ width: 2160, height: 2159, format: "image/jpeg" });
  expect((await photo("PUT")).status).toBe(422);
  images.output.mockResolvedValue({ response: () => new Response(new Uint8Array(2_000_001)) });
  expect((await photo("PUT")).status).toBe(413);
  expect(bucket.put).not.toHaveBeenCalled();
});

it("allows 10 photo uploads per minute across a manager's crews and members", async () => {
  const db = drizzle(sqlite);
  const otherCrewId = createId();
  db.insert(crew)
    .values({ id: otherCrewId, managerId, name: "North", slug: "north", status: "submitted" })
    .run();
  for (let i = 0; i < 9; i++) {
    expect((await photo("PUT")).status).toBe(200);
  }
  expect((await photo("PUT", { crewId, memberId })).status).toBe(200);
  expect((await photo("PUT", { crewId: otherCrewId })).status).toBe(429);
  expect(images.info).toHaveBeenCalledTimes(10);
  expect(bucket.put).toHaveBeenCalledTimes(10);
  db.update(rateLimit)
    .set({ lastRequest: Date.now() - 61_000 })
    .run();
  expect((await photo("PUT")).status).toBe(200);
});

it("allows the 100th daily attempt and resets the daily limit after 24 hours", async () => {
  const db = drizzle(sqlite);
  const key = `crew-photo-day:${managerId}`;
  db.insert(rateLimit).values({ key, count: 99, lastRequest: Date.now() }).run();
  expect((await photo("PUT")).status).toBe(200);
  const blocked = await photo("PUT", { crewId, memberId });
  expect(blocked.status).toBe(429);
  expect(await blocked.text()).toContain("Daily photo upload limit");
  expect(images.info).toHaveBeenCalledTimes(1);
  expect(bucket.put).toHaveBeenCalledTimes(1);
  db.update(rateLimit)
    .set({ lastRequest: Date.now() - 86_401_000 })
    .where(eq(rateLimit.key, key))
    .run();
  expect((await photo("PUT")).status).toBe(200);
});

it("replaces exactly one member object even after registration and restricts master reads", async () => {
  const params = { crewId, memberId };
  const first = await (await photo("PUT", params)).json();
  const second = await (await photo("PUT", params)).json();
  expect(second.photoUpdatedAt).toBeGreaterThan(first.photoUpdatedAt);
  expect(bucket.put.mock.calls.map(([key]) => key)).toEqual([memberKey, memberKey]);
  session.mockResolvedValueOnce(null);
  expect((await photo("GET", params)).status).toBe(404);
  expect(bucket.get).not.toHaveBeenCalled();
  bucket.get.mockResolvedValue(new Response("master"));
  admin.mockReturnValue(true);
  const full = await photo("GET", params);
  expect(full.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await full.text()).toBe("master");
  expect(await (await photo("DELETE", params)).json()).toEqual({ photoUpdatedAt: null });
  expect(bucket.delete).toHaveBeenCalledWith(memberKey);
});

it("retries a transient metadata failure without writing twice to R2", async () => {
  let attempts = 0;
  sqlite.function("commit_attempt", () => ++attempts);
  sqlite.exec(`
    CREATE TRIGGER fail_once BEFORE UPDATE OF photo_updated_at ON crew
    WHEN commit_attempt() = 1 BEGIN SELECT RAISE(ABORT, 'temporary failure'); END;
  `);
  const response = await photo("PUT");
  expect(response.status).toBe(200);
  expect(attempts).toBe(2);
  expect(bucket.put).toHaveBeenCalledOnce();
  expect(drizzle(sqlite).select().from(crew).get()).toMatchObject({
    photoUpdatedAt: (await response.json()).photoUpdatedAt,
    photoLockUntil: null,
  });
});

it("keeps the previous photo timestamp and unlocks the slot when R2 fails", async () => {
  const first = await (await photo("PUT")).json();
  bucket.put.mockRejectedValueOnce(new Error("Unavailable"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect((await photo("PUT")).status).toBe(503);
    expect(drizzle(sqlite).select().from(crew).get()).toMatchObject({
      photoUpdatedAt: first.photoUpdatedAt,
      photoLockUntil: null,
    });
    expect(bucket.delete).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});

it("rejects overlapping writes and removes the object if the lineup row disappears during upload", async () => {
  const params = { crewId, memberId };
  bucket.put.mockImplementationOnce(async () => {
    expect((await photo("DELETE", params)).status).toBe(409);
    drizzle(sqlite).delete(crewMember).where(eq(crewMember.id, memberId)).run();
  });
  expect((await photo("PUT", params)).status).toBe(404);
  expect(bucket.delete).toHaveBeenCalledWith(memberKey);
});
