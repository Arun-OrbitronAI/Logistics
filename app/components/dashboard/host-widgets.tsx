import type { Widget } from "@arun-orbitronai/analytics-dashboard";
import {
  type DataTableData,
  dataTableWidget,
  type StatCardData,
  statCardWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { HostWidgetId } from "~/modules/dashboards";
import { COUNTS_BY_OWNER_LIMIT } from "~/modules/tasks";
import { chartWidgets } from "./chart-widgets";
import { fromHost } from "./from-host";
import { taskBoardWidget } from "./task-board";

// The reference host's Widgets: the six Base Widgets and its own task board,
// each reading the tasks the signed-in User may see from the Widget data
// resource route. The charts are in chart-widgets.tsx. Which of them a User
// sees is their Roles' choice (the dashboards module's `canAccessWidget`).

type TasksByUserColumn = "user" | "open" | "done";

export const hostWidgets: Widget[] = [
  statCardWidget({
    id: HostWidgetId.OpenTasks,
    meta: {
      title: "Open tasks",
      description: "Tasks not yet done, the same on every Tab.",
    },
    dataFetcher: fromHost<StatCardData>(),
  }),
  statCardWidget({
    id: HostWidgetId.TasksDone,
    meta: {
      title: "Tasks done",
      description:
        "Tasks done, the same on every Tab. Refreshed every 5 seconds.",
    },
    pollingIntervalMs: 5000,
    dataFetcher: fromHost<StatCardData>(),
  }),
  dataTableWidget<TasksByUserColumn>({
    id: HostWidgetId.TasksByUser,
    // Its title names the limit it stops at (ADR 0018).
    meta: {
      title: `Tasks by User (top ${COUNTS_BY_OWNER_LIMIT})`,
      description: `The ${COUNTS_BY_OWNER_LIMIT} Users with most open tasks.`,
    },
    columns: [
      { key: "user", label: "User" },
      { key: "open", label: "Open" },
      { key: "done", label: "Done" },
    ],
    dataFetcher: fromHost<DataTableData<TasksByUserColumn>>(),
  }),
  ...chartWidgets,
  taskBoardWidget,
];
