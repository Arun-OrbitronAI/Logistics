import type {
  DashboardDocument,
  PlacementSize,
} from "@arun-orbitronai/analytics-dashboard";

/**
 * The IDs of the Widgets the reference host registers. A Widget's ID is
 * permanent: saved Dashboard documents name it (ADR 0010).
 */
export const HostWidgetId = {
  OpenTasks: "open-tasks",
  TasksDone: "tasks-done",
  TasksByUser: "tasks-by-user",
  /** Always empty: shows the Frame's empty state. */
  OverdueTasks: "overdue-tasks",
  /** Always fails: shows the Frame's error state. */
  TaskFeed: "task-feed",
  // One of each chart Base Widget, with data the page makes up.
  TasksOverTime: "tasks-over-time",
  TasksByStatus: "tasks-by-status",
  TasksByUserChart: "tasks-by-user-chart",
  OpenTasksByAge: "open-tasks-by-age",
} as const;
export type HostWidgetId = (typeof HostWidgetId)[keyof typeof HostWidgetId];

/**
 * The Dashboard document the seed saves for each seeded User: one Overview
 * Tab with a Placement of each host Widget. A User the seed did not create
 * starts from the framework's own empty Tab until Templates arrive.
 */
export function overviewDocument(): DashboardDocument {
  const placement = (
    widgetId: HostWidgetId,
    size: PlacementSize = { columns: 1, rows: 1 }
  ) => ({
    id: `overview-${widgetId}`,
    widgetId,
    size,
  });
  return {
    schemaVersion: 1,
    activeTabId: "overview",
    tabs: [
      {
        id: "overview",
        name: "Overview",
        templateId: null,
        edited: false,
        placements: [
          placement(HostWidgetId.OpenTasks),
          placement(HostWidgetId.TasksDone),
          placement(HostWidgetId.OverdueTasks),
          placement(HostWidgetId.TaskFeed),
          placement(HostWidgetId.TasksByUser, { columns: 2, rows: 2 }),
          placement(HostWidgetId.TasksOverTime, { columns: 2, rows: 2 }),
          placement(HostWidgetId.TasksByStatus, { columns: 1, rows: 2 }),
          placement(HostWidgetId.TasksByUserChart, { columns: 2, rows: 2 }),
          placement(HostWidgetId.OpenTasksByAge, { columns: 2, rows: 2 }),
        ],
      },
    ],
  };
}
