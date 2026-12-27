import { beforeEach, describe, expect, it } from "vitest";
import { UserAccessLevel } from "~/db/schema";
import {
  createTestDb,
  fixedClock,
  insertUser,
  seedBaseData,
  type TestDb,
} from "~/test/setup";
import {
  COUNTS_BY_OWNER_LIMIT,
  createTaskStore,
  type TaskStore,
} from "../index.server";

let db: TestDb;
let store: TaskStore;
let users: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  db = createTestDb();
  store = createTaskStore(db, fixedClock());
  users = seedBaseData(db);
});

describe("counts", () => {
  it("is zero and zero with no tasks", () => {
    expect(store.counts()).toEqual({ open: 0, done: 0 });
  });

  it("counts every User's open and done tasks, not deleted ones", () => {
    store.create(users.member.id, "Open one");
    store.create(users.other.id, "Open two");
    const done = store.create(users.member.id, "Done");
    store.complete(users.member, done.id);
    const gone = store.create(users.admin.id, "Deleted");
    store.remove(users.admin, gone.id);

    expect(store.counts()).toEqual({ open: 2, done: 1 });
  });
});

describe("countsByOwner", () => {
  it("lists each User with their counts, most open first, then by name", () => {
    store.create(users.other.id, "Open");
    store.create(users.other.id, "Open too");
    const done = store.create(users.member.id, "Done");
    store.complete(users.member, done.id);
    const gone = store.create(users.member.id, "Deleted");
    store.remove(users.member, gone.id);

    expect(store.countsByOwner()).toEqual([
      { userId: users.other.id, name: "Olu Other", open: 2, done: 0 },
      { userId: users.admin.id, name: "Ada Admin", open: 0, done: 0 },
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
    expect(store.countsByOwner()).toHaveLength(COUNTS_BY_OWNER_LIMIT);
  });
});
