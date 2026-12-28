import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, fixedClock, seedBaseData } from "~/test/setup";
import { BOARD_LIMIT, WEEKS_OF_ACTIVITY } from "../index";
import { createTaskStore, type TaskStore } from "../index.server";

let clock: ReturnType<typeof fixedClock>;
let store: TaskStore;
let users: ReturnType<typeof seedBaseData>;

/** Moves the clock forward to `iso`. */
function at(iso: string) {
  clock.advance(Date.parse(iso) - clock.now().getTime());
}

beforeEach(() => {
  const db = createTestDb();
  clock = fixedClock("2025-12-01T10:00:00Z");
  store = createTaskStore(db, clock);
  users = seedBaseData(db);
});

describe("weeklyActivity", () => {
  // Read at 2026-01-15T10:00:00Z: six weeks, the first from 2025-12-04T10:00.
  const NOW = "2026-01-15T10:00:00Z";
  const starts = [
    "2025-12-04",
    "2025-12-11",
    "2025-12-18",
    "2025-12-25",
    "2026-01-01",
    "2026-01-08",
  ];
  const empty = starts.map((start) => ({
    start,
    opened: 0,
    stillOpen: 0,
    done: 0,
  }));

  it("covers six weeks up to now, oldest first, zero with no tasks", () => {
    at(NOW);
    expect(WEEKS_OF_ACTIVITY).toBe(6);
    expect(store.weeklyActivity(users.admin)).toEqual(empty);
  });

  it("counts each task in the week it was opened and the week it was done", () => {
    const tooOld = store.create(users.member.id, "Opened before the weeks");
    at("2025-12-04T10:00:00Z");
    store.complete(users.member, tooOld.id);
    at("2025-12-11T09:59:59Z");
    store.create(users.member.id, "Last second of the first week");
    at("2025-12-11T10:00:00Z");
    store.create(users.member.id, "First second of the second week");
    at("2026-01-14T10:00:00Z");
    const done = store.create(users.member.id, "Opened and done");
    store.complete(users.member, done.id);
    const gone = store.create(users.member.id, "Deleted");
    store.remove(users.member, gone.id);
    at(NOW);
    store.create(users.member.id, "Opened now, after the weeks");

    expect(store.weeklyActivity(users.admin)).toEqual([
      { start: starts[0], opened: 1, stillOpen: 1, done: 1 },
      { start: starts[1], opened: 1, stillOpen: 1, done: 0 },
      ...empty.slice(2, 5),
      { start: starts[5], opened: 1, stillOpen: 0, done: 1 },
    ]);
  });

  it("counts only a member's own tasks", () => {
    at("2026-01-14T10:00:00Z");
    store.create(users.member.id, "Mo's");
    store.create(users.other.id, "Olu's");
    at(NOW);

    const lastWeek = (actor: typeof users.admin) =>
      store.weeklyActivity(actor)[5];
    expect(lastWeek(users.admin)).toMatchObject({ opened: 2, stillOpen: 2 });
    expect(lastWeek(users.member)).toMatchObject({ opened: 1, stillOpen: 1 });
  });
});

describe("board", () => {
  it("is two empty columns with no tasks", () => {
    expect(store.board(users.admin)).toEqual({ open: [], done: [] });
  });

  it("lists open and done tasks by column, newest first, with their owner", () => {
    const first = store.create(users.member.id, "First");
    clock.advance(1000);
    const second = store.create(users.other.id, "Second");
    clock.advance(1000);
    const done = store.create(users.member.id, "Done");
    store.complete(users.member, done.id);
    const gone = store.create(users.member.id, "Deleted");
    store.remove(users.member, gone.id);

    expect(store.board(users.admin)).toEqual({
      open: [
        { id: second.id, title: "Second", owner: "Olu Other" },
        { id: first.id, title: "First", owner: "Mo Member" },
      ],
      done: [{ id: done.id, title: "Done", owner: "Mo Member" }],
    });
  });

  it("lists only a member's own tasks", () => {
    store.create(users.member.id, "Mo's");
    store.create(users.other.id, "Olu's");

    expect(store.board(users.member).open.map((task) => task.title)).toEqual([
      "Mo's",
    ]);
  });

  it("shows at most BOARD_LIMIT tasks in a column, the newest", () => {
    for (let n = 0; n <= BOARD_LIMIT; n += 1) {
      store.create(users.member.id, `Task ${n}`);
    }

    const open = store.board(users.admin).open;
    expect(open).toHaveLength(BOARD_LIMIT);
    expect(open[0].title).toBe(`Task ${BOARD_LIMIT}`);
    expect(open.at(-1)?.title).toBe("Task 1");
  });
});
