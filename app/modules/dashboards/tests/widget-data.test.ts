import { beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "~/db/schema";
import { type Actor, BOARD_LIMIT } from "~/modules/tasks";
import { createTaskStore, type TaskStore } from "~/modules/tasks/index.server";
import { createTestDb, fixedClock, seedBaseData } from "~/test/setup";
import { HostWidgetId, ROLES } from "../index";
import { createWidgetData, type WidgetData } from "../index.server";

let clock: ReturnType<typeof fixedClock>;
let tasks: TaskStore;
let widgetData: WidgetData;
let users: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  const db = createTestDb();
  clock = fixedClock("2026-01-14T10:00:00Z");
  tasks = createTaskStore(db, clock);
  widgetData = createWidgetData({ tasks });
  users = seedBaseData(db);
  tasks.create(users.member.id, "Open");
  tasks.create(users.member.id, "Open too");
  const done = tasks.create(users.other.id, "Done");
  tasks.complete(users.other, done.id);
  clock.advance(24 * 60 * 60 * 1000);
});

/** Reads as `actor` with both Roles, so every Widget is permitted. */
const read = (widgetId: string, actor: Actor = users.admin) =>
  widgetData.read({ actor, roles: ROLES }, widgetId);

/** The six weeks up to now, the last of them holding every task. */
const lastWeekOnly = <T>(last: T, empty: T) => [
  ...Array.from({ length: 5 }, () => empty),
  last,
];
const WEEK_STARTS = [
  "2025-12-04",
  "2025-12-11",
  "2025-12-18",
  "2025-12-25",
  "2026-01-01",
  "2026-01-08",
];
const categories = <T>(values: T[]) =>
  values.map((v, i) => ({ label: WEEK_STARTS[i], values: v }));

/** What a StatCard says it counts, for an Admin and for a Member. */
const ALL = "All Users' tasks, the same on every Tab";
const OWN = "Your tasks, the same on every Tab";

describe("read", () => {
  it("serves Open tasks as a StatCard figure", () => {
    expect(read(HostWidgetId.OpenTasks)).toEqual({ value: 2, note: ALL });
  });

  it("serves Tasks done as a StatCard figure, current on each read", () => {
    expect(read(HostWidgetId.TasksDone)).toEqual({ value: 1, note: ALL });
    const next = tasks.create(users.admin.id, "Another");
    tasks.complete(users.admin, next.id);
    expect(read(HostWidgetId.TasksDone)).toEqual({ value: 2, note: ALL });
  });

  it("serves a member only their own tasks, as the tasks page does", () => {
    const asOther = (widgetId: string) => read(widgetId, users.other);
    expect(asOther(HostWidgetId.OpenTasks)).toEqual({ value: 0, note: OWN });
    expect(asOther(HostWidgetId.TasksDone)).toEqual({ value: 1, note: OWN });
    expect(asOther(HostWidgetId.TasksByUser)).toEqual({
      rows: [{ user: "Olu Other", open: 0, done: 1 }],
    });
    expect(asOther(HostWidgetId.TaskBoard)).toMatchObject({
      open: [],
      done: [{ title: "Done", owner: "Olu Other" }],
    });
  });

  it("serves Tasks by User as DataTable rows", () => {
    expect(read(HostWidgetId.TasksByUser)).toEqual({
      rows: [
        { user: "Mo Member", open: 2, done: 0 },
        { user: "Ada Admin", open: 0, done: 0 },
        { user: "Olu Other", open: 0, done: 1 },
      ],
    });
  });

  it("serves Open and done by User as BarChart Categories", () => {
    expect(read(HostWidgetId.TasksByUserChart)).toEqual({
      categories: [
        { label: "Mo Member", values: { open: 2, done: 0 } },
        { label: "Ada Admin", values: { open: 0, done: 0 } },
        { label: "Olu Other", values: { open: 0, done: 1 } },
      ],
    });
  });

  it("serves Tasks by status as a DonutChart's values", () => {
    expect(read(HostWidgetId.TasksByStatus)).toEqual({
      values: { open: 2, done: 1 },
    });
  });

  it("serves Tasks over time as a LineChart's weeks, opened and done", () => {
    expect(read(HostWidgetId.TasksOverTime)).toEqual({
      categories: categories(
        lastWeekOnly({ opened: 3, done: 1 }, { opened: 0, done: 0 })
      ),
    });
  });

  it("serves Tasks opened each week as an AreaChart's weeks, still open and done since", () => {
    expect(read(HostWidgetId.TasksOpenedByWeek)).toEqual({
      categories: categories(
        lastWeekOnly(
          { stillOpen: 2, doneSince: 1 },
          { stillOpen: 0, doneSince: 0 }
        )
      ),
    });
  });

  it("serves the task board as its open and done tasks", () => {
    const board = read(HostWidgetId.TaskBoard) as ReturnType<
      TaskStore["board"]
    >;
    expect(board.open.map((task) => task.title)).toEqual(["Open too", "Open"]);
    expect(board.done.map((task) => task.owner)).toEqual(["Olu Other"]);
    expect(board.open.length).toBeLessThanOrEqual(BOARD_LIMIT);
  });

  it.each(["no-such-widget", "toString", "state-error"])(
    "has no data for %s",
    (widgetId) => {
      expect(() => read(widgetId)).toThrow(
        expect.objectContaining({
          name: "DashboardError",
          status: 404,
          message: `No Widget data for ${widgetId}.`,
        })
      );
    }
  );
});

describe("read, by Role", () => {
  const readAs = (roles: UserRole[], widgetId: string) =>
    widgetData.read({ actor: users.admin, roles }, widgetId);

  it("serves the StatCards to a User with no Roles, and refuses the rest", () => {
    expect(readAs([], HostWidgetId.OpenTasks)).toEqual({ value: 2, note: ALL });
    expect(() => readAs([], HostWidgetId.TaskBoard)).toThrow(
      expect.objectContaining({
        name: "DashboardError",
        status: 403,
        message: "Your Roles do not permit task-board.",
      })
    );
  });

  it("refuses Finance's Widgets to Operations, and Operations' to Finance", () => {
    expect(() =>
      readAs([UserRole.Operations], HostWidgetId.TasksByStatus)
    ).toThrow(expect.objectContaining({ status: 403 }));
    expect(() => readAs([UserRole.Finance], HostWidgetId.TasksByUser)).toThrow(
      expect.objectContaining({ status: 403 })
    );
    expect(readAs([UserRole.Finance], HostWidgetId.TasksByStatus)).toEqual({
      values: { open: 2, done: 1 },
    });
  });

  it("serves every host Widget to a User with both Roles", () => {
    for (const widgetId of Object.values(HostWidgetId)) {
      expect(() => read(widgetId)).not.toThrow();
    }
  });
});
