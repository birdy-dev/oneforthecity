import { readFileSync } from "node:fs";

import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { saveCrewAndLineup } from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { registerCrew } from "@/src/features/crew/crew-registration.server";
import { cleanUpDeletedPhotos } from "@/src/features/crew/photo-cleanup.server";
import { user } from "@/src/lib/db/auth-schema";
import type { Db } from "@/src/lib/db/db.server";
import { crew, crewMember, pendingPhotoDeletion } from "@/src/lib/db/schema";
import { sendEmail } from "@/src/lib/email/email.server";

vi.mock("@/src/lib/email/email.server", () => ({ sendEmail: vi.fn() }));
const deleteObjects = vi.hoisted(() => vi.fn());
vi.mock("cloudflare:workers", () => ({ env: { CREW_PHOTOS: { delete: deleteObjects } } }));

const migration = ["0000_store.sql", "0004_crew_photos.sql"]
  .map((file) => readFileSync(new URL(`../../../drizzle/${file}`, import.meta.url), "utf8"))
  .join("\n");
const baseURL = "https://example.test";
let sqlite: Database.Database;

beforeEach(() => {
  sqlite = new Database(":memory:");
  sqlite.exec(migration);
});
afterEach(() => {
  sqlite.close();
  vi.clearAllMocks();
});

function setupCrew() {
  const db = drizzle(sqlite);
  const manager = db
    .insert(user)
    .values({
      name: "Taylor",
      email: "taylor@example.test",
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning()
    .get();
  const team = db
    .insert(crew)
    .values({ name: "River City", slug: "river-city", managerId: manager.id })
    .returning()
    .get();
  const members = db
    .insert(crewMember)
    .values(
      Array.from({ length: 5 }, (_, i) => ({
        crewId: team.id,
        firstName: "Dancer",
        lastName: String(i),
        under16: true,
      })),
    )
    .returning()
    .all();
  const scope = eq(crew.id, team.id);
  // Registration uses the SQLite queries shared by D1 and better-sqlite3.
  const register = (categories: Parameters<typeof registerCrew>[2]) =>
    registerCrew(db as unknown as Db, scope, categories, baseURL);
  const read = () => db.select().from(crew).where(scope).get();
  return { db, members, register, read };
}

it("retries failed photo cleanup, including members removed by a crew cascade", async () => {
  const { db, members, read } = setupCrew();
  const crewId = read()!.id;
  db.update(crew).set({ photoUpdatedAt: 1 }).run();
  for (const { id } of members.slice(0, 2)) {
    db.update(crewMember).set({ photoUpdatedAt: 1 }).where(eq(crewMember.id, id)).run();
  }
  db.delete(crewMember).where(eq(crewMember.id, members[0].id)).run();
  expect(db.select().from(pendingPhotoDeletion).all()).toMatchObject([
    { crewId, memberId: members[0].id },
  ]);
  db.delete(crew).where(eq(crew.id, crewId)).run();
  expect(db.select().from(pendingPhotoDeletion).all()).toMatchObject([
    { crewId, memberId: members[0].id },
    { crewId, memberId: members[1].id },
    { crewId, memberId: null },
  ]);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    deleteObjects.mockRejectedValueOnce(new Error("Unavailable"));
    await cleanUpDeletedPhotos(db as unknown as Db);
    expect(log).toHaveBeenCalledOnce();
    expect(db.select().from(pendingPhotoDeletion).all()).toHaveLength(3);
    await cleanUpDeletedPhotos(db as unknown as Db);
    expect(deleteObjects).toHaveBeenLastCalledWith([
      `${crewId}/members/${members[0].id}.webp`,
      `${crewId}/members/${members[1].id}.webp`,
      `${crewId}/crew.webp`,
    ]);
    expect(db.select().from(pendingPhotoDeletion).all()).toHaveLength(0);
  } finally {
    log.mockRestore();
  }
});

it.each(["u16_breaking", "u16_openstyle"] as const)(
  "requires every dancer to be under 16 for %s",
  async (category) => {
    const { db, members, register, read } = setupCrew();
    const dancer = eq(crewMember.id, members[0].id);
    db.update(crewMember).set({ under16: false }).where(dancer).run();
    await expect(register(["breaking", category])).rejects.toMatchObject({
      body: { code: "CREW_U16_INELIGIBLE" },
    });
    expect(read()).toMatchObject({ status: "draft", categories: [] });
    expect(sendEmail).not.toHaveBeenCalled();
    db.update(crewMember).set({ under16: true }).where(dancer).run();
    await register(["breaking", category]);
    expect(read()).toMatchObject({ status: "submitted", categories: ["breaking", category] });
    expect(sendEmail).toHaveBeenCalledTimes(2);
  },
);

it("confirms overlapping submissions only once and rejects a conflicting retry", async () => {
  const { register, read } = setupCrew();
  await Promise.all([register(["breaking", "openstyle"]), register(["openstyle", "breaking"])]);
  await expect(register(["breaking"])).rejects.toMatchObject({ status: "CONFLICT" });
  expect(read()).toMatchObject({ status: "submitted", categories: ["breaking", "openstyle"] });
  expect(sendEmail).toHaveBeenCalledTimes(2);
  expect(sendEmail).toHaveBeenCalledWith({
    to: "taylor@example.test",
    email: expect.objectContaining({ template: "crew-registration-confirmation" }),
  });
  expect(sendEmail).toHaveBeenCalledWith({
    to: "contact@oneforthecity.com",
    email: {
      template: "crew-registration-notification",
      args: {
        adminUrl: `${baseURL}/admin/crews/river-city`,
        crewName: "River City",
        categories: ["breaking", "openstyle"],
      },
    },
  });
});

it("keeps the registration and manager confirmation when the notification fails", async () => {
  const { register, read } = setupCrew();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    vi.mocked(sendEmail)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("Unavailable"));
    await register(["breaking"]);
    expect(read()?.status).toBe("submitted");
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledWith("Failed to send crew registration notification", read()!.id);
  } finally {
    log.mockRestore();
  }
});

it("notifies organizers on admin registration and skips later edits", async () => {
  const { db, read, members } = setupCrew();
  const { id, name } = read()!;
  const batchDb = Object.assign(db, {
    async batch(statements: PromiseLike<unknown>[]) {
      const results = [];
      for (const statement of statements) results.push(await statement);
      return results;
    },
  });
  vi.stubEnv("BETTER_AUTH_URL", baseURL);
  try {
    for (const wasRegistered of [false, true]) {
      await saveCrewAndLineup(
        batchDb as unknown as Db,
        id,
        { name, members: [], categories: ["breaking"] },
        {
          writeCrew: db.update(crew).set({ name }).where(eq(crew.id, id)),
          currentMemberCount: members.length,
          wasRegistered,
        },
      );
    }
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail).toHaveBeenCalledWith({
      to: "contact@oneforthecity.com",
      email: {
        template: "crew-registration-notification",
        args: {
          adminUrl: `${baseURL}/admin/crews/river-city`,
          crewName: name,
          categories: ["breaking"],
        },
      },
    });
  } finally {
    vi.unstubAllEnvs();
  }
});
