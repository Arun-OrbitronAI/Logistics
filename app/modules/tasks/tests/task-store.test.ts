import { beforeEach, describe, expect, it } from "vitest";
import { TaskStatus, UserAccessLevel } from "~/db/schema";
import {
  createTestDb,
  fixedClock,
  seedBaseData,
  type TestDb,
} from "~/test/setup";
import { MAX_OPEN_TASKS, PAGE_SIZE } from "../index";
import { createTaskStore, type TaskStore } from "../index.server";

let db: TestDb;
let clock: ReturnType<typeof fixedClock>;
let store: TaskStore;
let users: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  db = createTestDb();
  clock = fixedClock();
  store = createTaskStore(db, clock);
  users = seedBaseData(db);
});

const actor = (u: { id: number; accessLevel: UserAccessLevel }) => ({
  id: u.id,
  accessLevel: u.accessLevel,
});

describe("create", () => {
  it("stores an open task stamped with the clock", () => {
    const task = store.create(users.member.id, "Write the spec");
    expect(task).toMatchObject({
      title: "Write the spec",
      status: TaskStatus.Open,
    });
    expect(task.createdAt).toEqual(clock.now());
  });

  it("refuses a task over the open-task limit", () => {
    for (let i = 0; i < MAX_OPEN_TASKS; i++)
      store.create(users.member.id, `Task ${i}`);
    expect(() => store.create(users.member.id, "One too many")).toThrow(
      expect.objectContaining({
        name: "TaskError",
        status: 409,
        message: `You already have ${MAX_OPEN_TASKS} open tasks.`,
      })
    );
    expect(store.listForOwner(users.member.id, 1).total).toBe(MAX_OPEN_TASKS);
  });
});

describe("listForOwner", () => {
  it("shows only the owner's tasks, newest first, one page at a time", () => {
    for (let i = 0; i < PAGE_SIZE + 1; i++) {
      store.create(users.member.id, `Task ${i}`);
      clock.advance(1000);
    }
    store.create(users.other.id, "Not mine");

    const first = store.listForOwner(users.member.id, 1);
    expect(first.rows).toHaveLength(PAGE_SIZE);
    expect(first.rows[0]?.title).toBe(`Task ${PAGE_SIZE}`);
    expect(first).toMatchObject({ total: PAGE_SIZE + 1, pageCount: 2 });
    expect(
      store.listForOwner(users.member.id, 2).rows.map((t) => t.title)
    ).toEqual(["Task 0"]);
  });
});

describe("complete", () => {
  it("marks the task done at the current time", () => {
    const task = store.create(users.member.id, "Ship it");
    clock.advance(60_000);
    const done = store.complete(actor(users.member), task.id);
    expect(done).toMatchObject({
      status: TaskStatus.Done,
      completedAt: clock.now(),
    });
  });

  it("stops a member changing someone else's task", () => {
    const task = store.create(users.other.id, "Theirs");
    expect(() => store.complete(actor(users.member), task.id)).toThrow(
      expect.objectContaining({
        status: 403,
        message: "You cannot change this task.",
      })
    );
  });

  it("lets an admin complete any task", () => {
    const task = store.create(users.other.id, "Theirs");
    expect(store.complete(actor(users.admin), task.id).status).toBe(
      TaskStatus.Done
    );
  });
});

describe("remove", () => {
  it("hides the task from its owner's list (soft delete)", () => {
    const task = store.create(users.member.id, "Temporary");
    store.remove(actor(users.member), task.id);
    expect(store.listForOwner(users.member.id, 1).total).toBe(0);
    expect(() => store.complete(actor(users.member), task.id)).toThrow(
      expect.objectContaining({ status: 404, message: "Task not found." })
    );
  });

  it("stops a member deleting someone else's task", () => {
    const task = store.create(users.other.id, "Theirs");
    expect(() => store.remove(actor(users.member), task.id)).toThrow(
      expect.objectContaining({ status: 403 })
    );
    expect(store.listForOwner(users.other.id, 1).total).toBe(1);
  });

  it("lets an admin delete any task", () => {
    const task = store.create(users.other.id, "Theirs");
    store.remove(actor(users.admin), task.id);
    expect(store.listForOwner(users.other.id, 1).total).toBe(0);
  });
});

describe("base data", () => {
  it("gives the admin the Admin access level and the others Member", () => {
    expect(users.admin.accessLevel).toBe(UserAccessLevel.Admin);
    expect(users.member.accessLevel).toBe(UserAccessLevel.Member);
    expect(users.other.accessLevel).toBe(UserAccessLevel.Member);
  });
});
