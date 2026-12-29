import { readdirSync, readFileSync } from "node:fs";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/d1";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { saveAdminCrew } from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import { createId } from "@/src/lib/db/id";
import * as schema from "@/src/lib/db/schema";

vi.mock("@/src/lib/email/email.server", () => ({ sendEmail: vi.fn() }));
vi.mock("@/src/lib/db/db.server", () => ({}));
vi.mock("@/src/lib/auth/admin-auth.server", () => ({}));

const migrations = new URL("../../../../drizzle/", import.meta.url);
const id = "crew000000000001";
const member = { firstName: "Casey", lastName: "Jones", alias: "", instagram: "", under16: false };
let sqlite: Database.Database;

// Execute the actual Drizzle D1 batches as SQLite transactions.
function prepare(query: string) {
  return {
    bind:
      (...args: unknown[]) =>
      () => {
        const statement = sqlite.prepare(query);
        if (statement.reader) return { results: statement.all(...args) };
        statement.run(...args);
        return { results: [] };
      },
  };
}
const db = drizzle(
  {
    prepare,
    batch: async (statements: (() => unknown)[]) =>
      sqlite.transaction(() => statements.map((run) => run()))(),
  } as unknown as D1Database,
  { schema },
);
const revision = () => sqlite.prepare("SELECT revision FROM crew").pluck().get() as number;
const snapshot = () => ({
  id,
  revision: revision(),
  name: "Test Crew",
  city: "",
  country: "",
  bio: "",
  instagram: "",
  categories: [],
  removedMemberIds: [],
  members: [],
});
function addMember() {
  const memberId = createId();
  sqlite
    .prepare(
      "INSERT INTO crew_member (id, crew_id, first_name, last_name) VALUES (?, ?, 'Casey', 'Jones')",
    )
    .run(memberId, id);
  return { ...member, id: memberId };
}

beforeEach(() => {
  sqlite = new Database(":memory:");
  for (const file of readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    sqlite.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
  sqlite.exec(`
    INSERT INTO user VALUES ('owner00000000001', 'Manager', 'owner@example.test', 1, 'crew_manager', NULL, 0, 0);
    INSERT INTO crew (id, name, slug, manager_id) VALUES ('${id}', 'Test Crew', 'test-crew', 'owner00000000001');
  `);
});
afterEach(() => {
  sqlite.close();
});

it.each(["UPDATE crew SET bio = 'Updated'", "UPDATE crew_member SET first_name = 'Updated'"])(
  "rejects a stale editor after %s",
  async (change) => {
    const members = [addMember()];
    const input = { ...snapshot(), members };
    sqlite.exec(change);
    await expect(saveAdminCrew(db, input)).rejects.toMatchObject({ statusCode: 409 });
    expect(
      sqlite.prepare("SELECT coalesce(bio, first_name) FROM crew, crew_member").pluck().get(),
    ).toBe("Updated");
  },
);

it("allows only one simultaneous addition to a nine-member draft", async () => {
  const members = Array.from({ length: 9 }, addMember);
  const input = { ...snapshot(), members: [...members, member] };
  const results = await Promise.allSettled([saveAdminCrew(db, input), saveAdminCrew(db, input)]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(sqlite.prepare("SELECT count(*) FROM crew_member").pluck().get()).toBe(10);
  await expect(saveAdminCrew(db, { ...snapshot(), members: [member] })).rejects.toMatchObject({
    statusCode: 409,
  });
});

it("aborts the whole batch if the crew disappears between read and write", async () => {
  const saving = saveAdminCrew(db, {
    ...snapshot(),
    manager: { type: "new", name: "New", email: "new@example.test" },
  });
  sqlite.exec("DELETE FROM crew");
  await expect(saving).rejects.toMatchObject({ statusCode: 404 });
  expect(sqlite.prepare("SELECT count(*) FROM user").pluck().get()).toBe(1);
});
