import { readFileSync } from "node:fs";

import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { registerCrew } from "@/src/features/crew/crew-registration.server";
import { user } from "@/src/lib/db/auth-schema";
import type { Db } from "@/src/lib/db/db.server";
import { crew, crewMember } from "@/src/lib/db/schema";
import { sendEmail } from "@/src/lib/email/email.server";

vi.mock("@/src/lib/email/email.server", () => ({ sendEmail: vi.fn() }));

const migration = readFileSync(new URL("../../../drizzle/0000_store.sql", import.meta.url), "utf8");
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
    expect(sendEmail).toHaveBeenCalledTimes(1);
  },
);

it("confirms overlapping submissions only once and rejects a conflicting retry", async () => {
  const { register, read } = setupCrew();
  await Promise.all([register(["breaking", "openstyle"]), register(["openstyle", "breaking"])]);
  await expect(register(["breaking"])).rejects.toMatchObject({ status: "CONFLICT" });
  expect(read()).toMatchObject({ status: "submitted", categories: ["breaking", "openstyle"] });
  expect(sendEmail).toHaveBeenCalledTimes(1);
});
