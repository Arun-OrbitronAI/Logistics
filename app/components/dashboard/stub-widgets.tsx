import {
  type DashboardDocument,
  defineWidget,
  SCHEMA_VERSION,
} from "@arun-orbitronai/analytics-dashboard";
import {
  DATA_TABLE_DEFAULT_SIZE,
  dataTableWidget,
  statCardWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";

// Stub Widgets with fixed data, until the dashboards module serves real data.
// Each shows one state of the Frame.

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

function Figure({ data }: { data: { value: string; caption: string } }) {
  return (
    <div>
      <p className="text-3xl font-semibold">{data.value}</p>
      <p className="text-sm text-muted-foreground">{data.caption}</p>
    </div>
  );
}

let polls = 0;

export const stubWidgets = [
  statCardWidget({
    id: "open-tasks",
    meta: { title: "Open tasks", description: "Tasks not yet done." },
    comparisonLabel: "since yesterday",
    dataFetcher: async ({ signal }) => {
      await wait(400, signal);
      return { value: 12, previous: 9 };
    },
  }),
  defineWidget({
    id: "tasks-done",
    meta: { title: "Tasks done", description: "Refreshed every 5 seconds." },
    defaultSize: { columns: 1, rows: 1 },
    pollingIntervalMs: 5000,
    dataFetcher: async ({ signal }) => {
      await wait(400, signal);
      polls += 1;
      return { value: String(polls), caption: "fetches so far, every 5 s" };
    },
    loadComponent: async () => Figure,
  }),
  defineWidget({
    id: "overdue-tasks",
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
    id: "task-feed",
    meta: { title: "Task feed", description: "Always fails to load." },
    defaultSize: { columns: 1, rows: 1 },
    dataFetcher: async () => {
      throw new Error("The stub task feed always fails.");
    },
    loadComponent: async () => Figure,
  }),
  dataTableWidget<"user" | "open" | "done">({
    id: "tasks-by-user",
    meta: { title: "Tasks by User", description: "Each User's Tasks." },
    columns: [
      { key: "user", label: "User" },
      { key: "open", label: "Open" },
      { key: "done", label: "Done" },
    ],
    dataFetcher: async ({ signal }) => {
      await wait(400, signal);
      return {
        rows: [
          { user: "Ada Admin", open: 4, done: 31 },
          { user: "Mo Member", open: 8, done: 1250 },
          { user: "Sam Member", open: 0, done: 17 },
        ],
      };
    },
  }),
];

export const stubDocument: DashboardDocument = {
  schemaVersion: SCHEMA_VERSION,
  activeTabId: "overview",
  tabs: [
    {
      id: "overview",
      name: "Overview",
      templateId: null,
      edited: false,
      placements: stubWidgets.map((widget) => ({
        id: `overview-${widget.id}`,
        widgetId: widget.id,
        size:
          widget.id === "tasks-by-user"
            ? DATA_TABLE_DEFAULT_SIZE
            : { columns: 1, rows: 1 },
      })),
    },
  ],
};
