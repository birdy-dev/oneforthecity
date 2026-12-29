import { readdirSync, readFileSync } from "node:fs";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/d1";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { z } from "zod";

const auth = vi.hoisted(() => ({ allowed: true }));
const sendEmail = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({ db: undefined as any }));

vi.mock("@/src/lib/email/email.server", () => ({ sendEmail }));
vi.mock("@/src/lib/db/db.server", () => ({ getDb: () => state.db }));
vi.mock("@/src/lib/auth/admin-auth.server", () => ({
  requireAdminAuth: () => {
    if (!auth.allowed) throw new Error("Admin authentication required.");
  },
}));

import {
  copyAdminCrew,
  createAdminCrew,
  deleteAdminCrew,
  registerAdminCrew,
  runAdminCrewMutation,
  saveAdminCrew,
  unregisterAdminCrew,
} from "@/src/features/crew/admin-crews/admin-crew-mutations.server";
import {
  createAdminCrewInput,
  saveAdminCrewInput,
} from "@/src/features/crew/admin-crews/admin-crew-validation";
import type { CrewCategory } from "@/src/features/crew/crew-categories";
import { registerVerifiedCrew } from "@/src/features/crew/verify-manager-email/crew-verification-plugin.server";

const drizzleDir = new URL("../../../../drizzle/", import.meta.url);
const migrations = readdirSync(drizzleDir)
  .filter((file) => file.endsWith(".sql"))
  .toSorted()
  .map((file) => readFileSync(new URL(file, drizzleDir), "utf8"));

const managerId = "manager000000001";
const otherManagerId = "manager000000002";
let sqlite: Database.Database;

// The parts of D1 that Drizzle uses. Like D1, a batch is one transaction.
function createD1(database: Database.Database) {
  const statement = (query: string, params: unknown[] = []) => {
    const execute = () => {
      const prepared = database.prepare(query);
      if (prepared.reader) return { results: prepared.all(...params), success: true, meta: {} };
      prepared.run(...params);
      return { results: [], success: true, meta: {} };
    };
    return {
      bind: (...values: unknown[]) => statement(query, values),
      execute,
      all: async () => execute(),
      run: async () => execute(),
      raw: async () => {
        const prepared = database.prepare(query);
        return prepared.raw().all(...params);
      },
    };
  };
  return {
    prepare: (query: string) => statement(query),
    batch: async (statements: ReturnType<typeof statement>[]) =>
      database.transaction(() => statements.map(({ execute }) => execute()))(),
  };
}

beforeEach(() => {
  sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  for (const migration of migrations) sqlite.exec(migration);
  state.db = drizzle(createD1(sqlite) as any);
  auth.allowed = true;
  sendEmail.mockReset();
  vi.stubEnv("BETTER_AUTH_URL", "https://example.test");
  addManager(managerId, "Taylor", "taylor@example.test");
  addManager(otherManagerId, "Morgan", "morgan@example.test");
});

afterEach(() => {
  sqlite.close();
  vi.unstubAllEnvs();
});

function addManager(id: string, name: string, email: string) {
  sqlite
    .prepare("INSERT INTO user VALUES (?, ?, ?, 1, 'crew_manager', NULL, 0, 0)")
    .run(id, name, email);
}

type CrewRow = { id: string; slug: string; status: string; categories: string; manager_id: string };
type MemberRow = { id: string; first_name: string; under_16: number };

const getCrew = (slug: string) =>
  sqlite.prepare("SELECT * FROM crew WHERE slug = ?").get(slug) as CrewRow &
    Record<string, unknown>;
const getMembers = (crewId: string) =>
  sqlite
    .prepare("SELECT * FROM crew_member WHERE crew_id = ? ORDER BY rowid")
    .all(crewId) as MemberRow[];

const existing = (id: string) => ({ type: "existing", id }) as const;
const newMembers = (count: number, under16 = false) =>
  Array.from({ length: count }, (_, index) => ({
    firstName: `Dancer${index + 1}`,
    lastName: "Test",
    alias: "",
    instagram: "",
    under16,
  }));

const run = (mutate: () => Promise<unknown>) => runAdminCrewMutation(mutate);

type SaveInput = z.input<typeof saveAdminCrewInput>;
function save(id: string, changes: Partial<SaveInput> = {}) {
  const input = saveAdminCrewInput.parse({
    id,
    status: "draft",
    name: "River City",
    city: "Edmonton",
    country: "Canada",
    instagram: "@rivercity",
    bio: "Bio",
    categories: [],
    members: [],
    removedMemberIds: [],
    ...changes,
  });
  return run(() => saveAdminCrew(state.db, input));
}

type CreateInput = z.input<typeof createAdminCrewInput>;
const addCrew = (input: Pick<CreateInput, "name" | "manager"> & Partial<CreateInput>) =>
  createAdminCrew(
    state.db,
    createAdminCrewInput.parse({
      city: "",
      country: "",
      instagram: "",
      bio: "",
      categories: [],
      members: [],
      ...input,
    }),
  );

async function createCrew({
  members = 0,
  under16 = false,
  categories = [] as CrewCategory[],
} = {}) {
  await addCrew({ name: "River City", manager: existing(managerId) });
  const { id } = getCrew("river-city");
  expect(await save(id, { members: newMembers(members, under16), categories })).toMatchObject({
    ok: true,
  });
  return { id, members: getMembers(id) };
}

const toInput = (rows: MemberRow[]) =>
  rows.map(({ id, first_name, under_16 }) => ({
    id,
    firstName: first_name,
    lastName: "Test",
    alias: "",
    instagram: "",
    under16: under_16 === 1,
  }));

describe("admin crew mutations", () => {
  it("rejects a mutation without admin access", async () => {
    auth.allowed = false;
    const mutate = vi.fn();
    expect(await run(mutate)).toMatchObject({ ok: false, status: 401 });
    expect(mutate).not.toHaveBeenCalled();
  });

  it("creates a registered crew with its manager and lineup in one save", async () => {
    await addCrew({
      name: "All At Once",
      city: "Edmonton",
      manager: { type: "new", name: "Riley", email: "riley@example.test" },
      categories: ["u16_breaking", "u16_openstyle"],
      members: newMembers(5, true),
    });
    const created = getCrew("all-at-once");
    expect(created).toMatchObject({
      city: "Edmonton",
      status: "submitted",
      categories: '["u16_breaking","u16_openstyle"]',
    });
    expect(getMembers(created.id)).toHaveLength(5);
    expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "riley@example.test" }),
    );
  });

  it.each([
    ["too few members", 4, "breaking", "5 to 10 members"],
    ["an adult in a U16 category", 5, "u16_breaking", "under 16"],
  ] as const)("creates nothing when a new crew has %s", async (_, count, category, message) => {
    const result = await run(() =>
      addCrew({
        name: "Not Eligible",
        manager: { type: "new", name: "Riley", email: "riley@example.test" },
        categories: [category],
        members: newMembers(count),
      }),
    );
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining(message) });
    expect(getCrew("not-eligible")).toBeUndefined();
    expect(sqlite.prepare("SELECT count(*) AS n FROM user").get()).toEqual({ n: 2 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("saves details, two categories, kept member IDs and new members together", async () => {
    const { id, members } = await createCrew({ members: 5 });
    const [removed, edited, ...rest] = toInput(members);
    const result = await save(id, {
      name: "Prairie Crew",
      categories: ["openstyle", "breaking"],
      members: [{ ...edited, firstName: "Edited" }, ...rest, ...newMembers(2)],
      removedMemberIds: [removed.id],
    });

    expect(result).toEqual({ ok: true, data: { slug: "prairie-crew" } });
    expect(getCrew("prairie-crew")).toMatchObject({
      id,
      city: "Edmonton",
      instagram: "rivercity",
      bio: "Bio",
      status: "submitted",
      categories: '["openstyle","breaking"]',
      manager_id: managerId,
    });
    const saved = getMembers(id);
    expect(saved).toHaveLength(6);
    expect(saved.slice(0, 4).map((member) => member.id)).toEqual(
      members.slice(1).map((member) => member.id),
    );
    expect(saved[0].first_name).toBe("Edited");
    expect(saved[5].id).toMatch(/^[a-z0-9]{16}$/);
    expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "taylor@example.test" }),
    );
  });

  it.each([
    ["too few members", { members: 4 }, "5 to 10 members"],
    ["too many members", { members: 11 }, "at most 10 members"],
    [
      "an adult in a U16 category",
      { members: 5, categories: ["u16_breaking" as const] },
      "under 16",
    ],
  ])("rolls back every change when a registration has %s", async (_, change, message) => {
    const { id } = await createCrew({ members: 0 });
    const result = await save(id, {
      name: "Renamed",
      manager: { type: "new", name: "New", email: "new@example.test" },
      categories: "categories" in change ? change.categories : ["breaking"],
      members: newMembers(change.members),
    });

    expect(result).toMatchObject({ ok: false, message: expect.stringContaining(message) });
    expect(getCrew("river-city")).toMatchObject({ status: "draft", manager_id: managerId });
    expect(getMembers(id)).toHaveLength(0);
    expect(sqlite.prepare("SELECT count(*) AS n FROM user").get()).toEqual({ n: 2 });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("can move a registered U16 crew to an adult lineup and category in one save", async () => {
    const { id, members } = await createCrew({
      members: 5,
      under16: true,
      categories: ["u16_breaking"],
    });
    sendEmail.mockReset();
    const result = await save(id, {
      status: "submitted",
      categories: ["breaking"],
      members: newMembers(5),
      removedMemberIds: members.map((member) => member.id),
    });
    expect(result).toMatchObject({ ok: true });
    expect(getCrew("river-city")).toMatchObject({
      status: "submitted",
      categories: '["breaking"]',
    });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("doesn't overwrite a registration or member the manager changed meanwhile", async () => {
    const { id, members } = await createCrew({ members: 5 });
    sqlite.prepare("DELETE FROM crew_member WHERE id = ?").run(members[0].id);
    expect(await save(id, { members: toInput(members) })).toMatchObject({ ok: false, status: 409 });

    // A member the editor never saw is kept.
    await save(id, { members: toInput(members.slice(2)) });
    expect(getMembers(id).map((member) => member.id)).toContain(members[1].id);

    sqlite.prepare("UPDATE crew SET status = 'submitted' WHERE id = ?").run(id);
    expect(await save(id)).toMatchObject({ ok: false, status: 409 });
    expect(getCrew("river-city").status).toBe("submitted");
  });

  it("requires a category while the crew is registered", async () => {
    const { id, members } = await createCrew({ members: 5, categories: ["breaking"] });
    expect(
      await save(id, { status: "submitted", members: toInput(members), categories: [] }),
    ).toMatchObject({ ok: false, status: 400 });
  });

  it.each([0, 5])(
    "protects a crew with %i members from duplicate public registration",
    async (count) => {
      sqlite.prepare("UPDATE user SET email_verified = 0 WHERE id = ?").run(managerId);
      await addCrew({
        name: "River City",
        manager: existing(managerId),
        members: newMembers(count),
        categories: count ? ["breaking"] : [],
      });
      const original = getCrew("river-city");
      const members = getMembers(original.id);

      await expect(
        registerVerifiedCrew(state.db, "new@example.test", {
          name: "River City",
          managerName: "New Manager",
        }),
      ).rejects.toMatchObject({ statusCode: 409, body: { code: "CREW_NAME_TAKEN" } });
      expect(getCrew("river-city")).toEqual(original);
      expect(getMembers(original.id)).toEqual(members);
      expect(sqlite.prepare("SELECT count(*) AS n FROM user").get()).toEqual({ n: 2 });
    },
  );

  it("rejects a taken crew name", async () => {
    const { id } = await createCrew();
    await addCrew({ name: "Taken", manager: existing(otherManagerId) });
    expect(await save(id, { name: "taken!" })).toMatchObject({
      ok: false,
      message: "That crew name is already taken.",
    });
  });

  it("transfers one crew without changing either account or the other crews", async () => {
    const { id } = await createCrew();
    await addCrew({ name: "Second", manager: existing(managerId) });
    const users = sqlite.prepare("SELECT * FROM user").all();
    expect(await save(id, { manager: existing(otherManagerId) })).toMatchObject({ ok: true });
    expect(getCrew("river-city").manager_id).toBe(otherManagerId);
    expect(getCrew("second").manager_id).toBe(managerId);
    expect(sqlite.prepare("SELECT * FROM user").all()).toEqual(users);
  });

  it("onboards a new manager with the crew and rejects an email that has an account", async () => {
    const create = (name: string, email: string) =>
      run(() => addCrew({ name, manager: { type: "new", name: "Riley", email } }));
    expect(await create("First", "riley@example.test")).toMatchObject({ ok: true });
    const account = sqlite
      .prepare("SELECT * FROM user WHERE email = 'riley@example.test'")
      .get() as { id: string };
    expect(account).toMatchObject({ name: "Riley", role: "crew_manager", email_verified: 1 });
    expect(getCrew("first").manager_id).toBe(account.id);
    expect(await create("Second", "riley@example.test")).toMatchObject({ ok: false, status: 409 });
    expect(getCrew("second")).toBeUndefined();
  });

  it("enforces the crew limit of the assigned manager", async () => {
    for (const name of ["One", "Two", "Three"]) {
      await addCrew({ name, manager: existing(managerId) });
    }
    expect(await run(() => addCrew({ name: "Four", manager: existing(managerId) }))).toMatchObject({
      ok: false,
      message: expect.stringContaining("already has 3 crews"),
    });
  });

  it("limits drafts to 10 members, but lets a larger crew be trimmed", async () => {
    const full = { ok: false, status: 409, message: "A crew can have at most 10 members." };
    const manager = existing(managerId);
    expect(
      await run(() => addCrew({ name: "Too Big", manager, members: newMembers(11) })),
    ).toMatchObject(full);
    expect(getCrew("too-big")).toBeUndefined();

    const { id, members } = await createCrew({ members: 10 });
    expect(
      await save(id, { members: [...toInput(members), ...newMembers(1)], bio: "Not saved" }),
    ).toMatchObject(full);
    // Members left out of the input still count, because they are kept.
    expect(await save(id, { members: newMembers(1) })).toMatchObject(full);
    expect(getCrew("river-city").bio).toBe("Bio");
    expect(
      await save(id, {
        members: [...toInput(members.slice(1)), ...newMembers(1)],
        removedMemberIds: [members[0].id],
      }),
    ).toMatchObject({ ok: true });
    expect(getMembers(id)).toHaveLength(10);

    const insert = sqlite.prepare(
      "INSERT INTO crew_member (id, crew_id, first_name, last_name, under_16) VALUES (?, ?, 'Old', 'Test', 0)",
    );
    for (const memberId of ["oldmember0000001", "oldmember0000002"]) insert.run(memberId, id);
    expect(await save(id, { removedMemberIds: ["oldmember0000001"] })).toMatchObject({ ok: true });
    expect(getMembers(id)).toHaveLength(11);
    expect(await run(() => copyAdminCrew(state.db, { id, name: "Copy", manager }))).toMatchObject(
      full,
    );
  });

  it("copies a registered crew as an independent draft with new IDs", async () => {
    const { id, members } = await createCrew({ members: 6, categories: ["breaking", "openstyle"] });
    await copyAdminCrew(state.db, {
      id,
      name: "River City (copy)",
      manager: existing(otherManagerId),
    });
    const copy = getCrew("river-city-copy");
    expect(copy).toMatchObject({ status: "draft", categories: "[]", bio: "Bio" });
    expect(copy.id).not.toBe(id);
    const copied = getMembers(copy.id);
    expect(copied.map((member) => member.first_name)).toEqual(
      members.map((member) => member.first_name),
    );
    const originalIds = new Set(members.map((member) => member.id));
    expect(copied.some((member) => originalIds.has(member.id))).toBe(false);

    await deleteAdminCrew(state.db, copy.id);
    expect(getMembers(copy.id)).toHaveLength(0);
    expect(getMembers(id)).toHaveLength(6);
  });

  it("registers, withdraws and registers again", async () => {
    const { id } = await createCrew({ members: 5 });
    await registerAdminCrew(state.db, { id, categories: ["breaking", "openstyle"] });
    expect(getCrew("river-city").categories).toBe('["breaking","openstyle"]');
    await unregisterAdminCrew(state.db, id);
    expect(getCrew("river-city")).toMatchObject({ status: "draft", categories: "[]" });
    await registerAdminCrew(state.db, { id, categories: ["openstyle"] });
    expect(getCrew("river-city")).toMatchObject({
      status: "submitted",
      categories: '["openstyle"]',
    });
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it("deletes a registered U16 crew and reports a missing one", async () => {
    const { id } = await createCrew({ members: 5, under16: true, categories: ["u16_openstyle"] });
    expect(await run(() => deleteAdminCrew(state.db, id))).toMatchObject({ ok: true });
    expect(await run(() => deleteAdminCrew(state.db, id))).toMatchObject({
      ok: false,
      status: 404,
      message: expect.stringContaining("no longer exists"),
    });
  });
});
