import { beforeEach, describe, expect, it } from "vitest";
import { createTaskStore, type TaskStore } from "~/modules/tasks/index.server";
import { createTestDb, fixedClock, seedBaseData } from "~/test/setup";
import { HostWidgetId } from "../index";
import { createWidgetData, type WidgetData } from "../index.server";

let tasks: TaskStore;
let widgetData: WidgetData;
let users: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  const db = createTestDb();
  tasks = createTaskStore(db, fixedClock());
  widgetData = createWidgetData({ tasks });
  users = seedBaseData(db);
  tasks.create(users.member.id, "Open");
  tasks.create(users.member.id, "Open too");
  const done = tasks.create(users.other.id, "Done");
  tasks.complete(users.other, done.id);
});

describe("read", () => {
  it("serves Open tasks as a StatCard figure", () => {
    expect(widgetData.read(HostWidgetId.OpenTasks)).toEqual({ value: 2 });
  });

  it("serves Tasks done as a StatCard figure, current on each read", () => {
    expect(widgetData.read(HostWidgetId.TasksDone)).toEqual({ value: 1 });
    const next = tasks.create(users.admin.id, "Another");
    tasks.complete(users.admin, next.id);
    expect(widgetData.read(HostWidgetId.TasksDone)).toEqual({ value: 2 });
  });

  it("serves Tasks by User as DataTable rows", () => {
    expect(widgetData.read(HostWidgetId.TasksByUser)).toEqual({
      rows: [
        { user: "Mo Member", open: 2, done: 0 },
        { user: "Ada Admin", open: 0, done: 0 },
        { user: "Olu Other", open: 0, done: 1 },
      ],
    });
  });

  it.each([
    HostWidgetId.OverdueTasks,
    HostWidgetId.TaskFeed,
    "no-such-widget",
    "toString",
  ])("has no data for %s", (widgetId) => {
    expect(() => widgetData.read(widgetId)).toThrow(
      expect.objectContaining({
        name: "DashboardError",
        status: 404,
        message: `No Widget data for ${widgetId}.`,
      })
    );
  });
});
