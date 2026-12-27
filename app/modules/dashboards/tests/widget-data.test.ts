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
    expect(widgetData.read(users.admin, HostWidgetId.OpenTasks)).toEqual({
      value: 2,
    });
  });

  it("serves Tasks done as a StatCard figure, current on each read", () => {
    const read = () => widgetData.read(users.admin, HostWidgetId.TasksDone);
    expect(read()).toEqual({ value: 1 });
    const next = tasks.create(users.admin.id, "Another");
    tasks.complete(users.admin, next.id);
    expect(read()).toEqual({ value: 2 });
  });

  it("serves a member only their own tasks, as the tasks page does", () => {
    const read = (widgetId: string) => widgetData.read(users.other, widgetId);
    expect(read(HostWidgetId.OpenTasks)).toEqual({ value: 0 });
    expect(read(HostWidgetId.TasksDone)).toEqual({ value: 1 });
    expect(read(HostWidgetId.TasksByUser)).toEqual({
      rows: [{ user: "Olu Other", open: 0, done: 1 }],
    });
  });

  it("serves Tasks by User as DataTable rows", () => {
    expect(widgetData.read(users.admin, HostWidgetId.TasksByUser)).toEqual({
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
    HostWidgetId.TasksOverTime,
    "no-such-widget",
    "toString",
  ])("has no data for %s", (widgetId) => {
    expect(() => widgetData.read(users.admin, widgetId)).toThrow(
      expect.objectContaining({
        name: "DashboardError",
        status: 404,
        message: `No Widget data for ${widgetId}.`,
      })
    );
  });
});
