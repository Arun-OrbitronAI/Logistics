import {
  type DashboardDocument,
  type PlacementSize,
  SCHEMA_VERSION,
} from "@arun-orbitronai/analytics-dashboard";
import {
  CATEGORY_CHART_DEFAULT_SIZE,
  DATA_TABLE_DEFAULT_SIZE,
  DONUT_CHART_DEFAULT_SIZE,
  STAT_CARD_DEFAULT_SIZE,
} from "@arun-orbitronai/analytics-dashboard/widgets";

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
  // Overdue tasks and Task feed are the host's own Widgets, not Base Widgets,
  // and each declares this size as its defaultSize.
  const oneCell: PlacementSize = { columns: 1, rows: 1 };
  const placement = (widgetId: HostWidgetId, size: PlacementSize) => ({
    id: `overview-${widgetId}`,
    widgetId,
    size,
  });
  return {
    schemaVersion: SCHEMA_VERSION,
    activeTabId: "overview",
    tabs: [
      {
        id: "overview",
        name: "Overview",
        templateId: null,
        edited: false,
        placements: [
          placement(HostWidgetId.OpenTasks, STAT_CARD_DEFAULT_SIZE),
          placement(HostWidgetId.TasksDone, STAT_CARD_DEFAULT_SIZE),
          placement(HostWidgetId.OverdueTasks, oneCell),
          placement(HostWidgetId.TaskFeed, oneCell),
          placement(HostWidgetId.TasksByUser, DATA_TABLE_DEFAULT_SIZE),
          placement(HostWidgetId.TasksOverTime, CATEGORY_CHART_DEFAULT_SIZE),
          placement(HostWidgetId.TasksByStatus, DONUT_CHART_DEFAULT_SIZE),
          placement(HostWidgetId.TasksByUserChart, CATEGORY_CHART_DEFAULT_SIZE),
          placement(HostWidgetId.OpenTasksByAge, CATEGORY_CHART_DEFAULT_SIZE),
        ],
      },
    ],
  };
}
