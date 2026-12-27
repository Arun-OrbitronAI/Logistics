import { describe, expect, it } from "vitest";
import { HostWidgetId, overviewDocument } from "../index";

describe("overviewDocument", () => {
  it("is one shown, unedited Overview Tab with a Placement of each host Widget", () => {
    const one = { columns: 1, rows: 1 };
    const two = { columns: 2, rows: 2 };
    expect(overviewDocument()).toEqual({
      schemaVersion: 1,
      activeTabId: "overview",
      tabs: [
        {
          id: "overview",
          name: "Overview",
          templateId: null,
          edited: false,
          placements: [
            { id: "overview-open-tasks", widgetId: "open-tasks", size: one },
            { id: "overview-tasks-done", widgetId: "tasks-done", size: one },
            {
              id: "overview-overdue-tasks",
              widgetId: "overdue-tasks",
              size: one,
            },
            { id: "overview-task-feed", widgetId: "task-feed", size: one },
            {
              id: "overview-tasks-by-user",
              widgetId: "tasks-by-user",
              size: two,
            },
            {
              id: "overview-tasks-over-time",
              widgetId: "tasks-over-time",
              size: two,
            },
            {
              id: "overview-tasks-by-status",
              widgetId: "tasks-by-status",
              size: { columns: 1, rows: 2 },
            },
            {
              id: "overview-tasks-by-user-chart",
              widgetId: "tasks-by-user-chart",
              size: two,
            },
            {
              id: "overview-open-tasks-by-age",
              widgetId: "open-tasks-by-age",
              size: two,
            },
          ],
        },
      ],
    });
  });

  it("places every host Widget exactly once", () => {
    const widgetIds = overviewDocument().tabs[0].placements.map(
      (placement) => placement.widgetId
    );
    expect(widgetIds.sort()).toEqual(Object.values(HostWidgetId).sort());
  });

  it("is a new document on each call, so one User's edit is not another's", () => {
    expect(overviewDocument()).not.toBe(overviewDocument());
  });
});
