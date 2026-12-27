import { beforeEach, describe, expect, it } from "vitest";
import { UserAccessLevel } from "~/db/schema";
import {
  createTestDb,
  fixedClock,
  insertUser,
  seedBaseData,
  type TestDb,
} from "~/test/setup";
import { COUNTS_BY_OWNER_LIMIT } from "../index";
import { createTaskStore, type TaskStore } from "../index.server";

let db: TestDb;
let store: TaskStore;
let users: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  db = createTestDb();
  store = createTaskStore(db, fixedClock());
  users = seedBaseData(db);
});

/** Two open tasks of Olu's; one done and one deleted task of Mo's. */
function arrange() {
  store.create(users.other.id, "Open");
  store.create(users.other.id, "Open too");
  const done = store.create(users.member.id, "Done");
  store.complete(users.member, done.id);
  const gone = store.create(users.member.id, "Deleted");
  store.remove(users.member, gone.id);
}

describe("counts", () => {
  it("is zero and zero with no tasks", () => {
    expect(store.counts(users.admin)).toEqual({ open: 0, done: 0 });
    expect(store.counts(users.member)).toEqual({ open: 0, done: 0 });
  });

  it("counts every User's open and done tasks for an admin, not deleted ones", () => {
    arrange();

    expect(store.counts(users.admin)).toEqual({ open: 2, done: 1 });
  });

  it("counts only a member's own tasks", () => {
    arrange();

    expect(store.counts(users.member)).toEqual({ open: 0, done: 1 });
    expect(store.counts(users.other)).toEqual({ open: 2, done: 0 });
  });
});

describe("countsByOwner", () => {
  it("lists each User for an admin, most open first, then by name", () => {
    arrange();

    expect(store.countsByOwner(users.admin)).toEqual([
      { userId: users.other.id, name: "Olu Other", open: 2, done: 0 },
      { userId: users.admin.id, name: "Ada Admin", open: 0, done: 0 },
      { userId: users.member.id, name: "Mo Member", open: 0, done: 1 },
    ]);
  });

  it("lists only a member, with their own counts", () => {
    arrange();

    expect(store.countsByOwner(users.member)).toEqual([
      { userId: users.member.id, name: "Mo Member", open: 0, done: 1 },
    ]);
  });

  it(`stops at ${COUNTS_BY_OWNER_LIMIT} Users`, () => {
    for (let i = 0; i < COUNTS_BY_OWNER_LIMIT; i++) {
      insertUser(db, {
        name: `User ${i}`,
        email: `user-${i}@example.com`,
        accessLevel: UserAccessLevel.Member,
      });
    }
    expect(store.countsByOwner(users.admin)).toHaveLength(
      COUNTS_BY_OWNER_LIMIT
    );
  });
});
