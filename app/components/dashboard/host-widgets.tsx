import {
  defineWidget,
  type FetchContext,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import {
  type DataTableData,
  dataTableWidget,
  type StatCardData,
  statCardWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { HostWidgetId } from "~/modules/dashboards";
import { COUNTS_BY_OWNER_LIMIT } from "~/modules/tasks";
import { chartWidgets } from "./chart-widgets";
import { fetchWidgetData } from "~/modules/dashboards/client";

// The reference host's Widgets. Three read their data from the Widget data
// resource route, which serves what the signed-in User may see; two show the
// Frame's empty and error states with data the page makes up; the charts are
// in chart-widgets.tsx.

const WIDGET_DATA_URL = "/api/widgets";

function fromHost<TData>() {
  return (context: FetchContext) =>
    fetchWidgetData<TData>(WIDGET_DATA_URL, context);
}

type TasksByUserColumn = "user" | "open" | "done";

export const hostWidgets: Widget[] = [
  statCardWidget({
    id: HostWidgetId.OpenTasks,
    meta: { title: "Open tasks", description: "Tasks not yet done." },
    dataFetcher: fromHost<StatCardData>(),
  }),
  statCardWidget({
    id: HostWidgetId.TasksDone,
    meta: { title: "Tasks done", description: "Refreshed every 5 seconds." },
    pollingIntervalMs: 5000,
    dataFetcher: fromHost<StatCardData>(),
  }),
  defineWidget({
    id: HostWidgetId.OverdueTasks,
    meta: { title: "Overdue tasks", description: "Tasks past their date." },
    defaultSize: { columns: 1, rows: 1 },
    dataFetcher: async () => [] as string[],
    isEmpty: (data) => data.length === 0,
    loadComponent: async () =>
      function Overdue({ data }: { data: string[] }) {
        return <p>{data.join(", ")}</p>;
      },
  }),
  defineWidget({
    id: HostWidgetId.TaskFeed,
    meta: { title: "Task feed", description: "Always fails to load." },
    defaultSize: { columns: 1, rows: 1 },
    dataFetcher: async (): Promise<string> => {
      throw new Error("The task feed always fails.");
    },
    loadComponent: async () =>
      function TaskFeed({ data }: { data: string }) {
        return <p>{data}</p>;
      },
  }),
  dataTableWidget<TasksByUserColumn>({
    id: HostWidgetId.TasksByUser,
    // The table has no pages, so its title says how many Users it stops at.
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
];
