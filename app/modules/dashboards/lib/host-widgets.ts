import type { PlacementSize } from "@arun-orbitronai/analytics-dashboard";

/**
 * The IDs of the Widgets the reference host registers: the six Base Widgets
 * (two StatCards among them) and its own task board. A Widget's ID is
 * permanent: saved Dashboard documents name it (ADR 0010).
 */
export const HostWidgetId = {
  OpenTasks: "open-tasks",
  TasksDone: "tasks-done",
  TasksByUser: "tasks-by-user",
  TasksOverTime: "tasks-over-time",
  TasksByStatus: "tasks-by-status",
  TasksByUserChart: "tasks-by-user-chart",
  TasksOpenedByWeek: "tasks-opened-by-week",
  /** The host's own Widget, a Kanban board of tasks: not a Base Widget. */
  TaskBoard: "task-board",
} as const;
export type HostWidgetId = (typeof HostWidgetId)[keyof typeof HostWidgetId];

/** The task board's default size: two columns of tasks, two rows tall. */
export const TASK_BOARD_SIZE: PlacementSize = { columns: 2, rows: 2 };
