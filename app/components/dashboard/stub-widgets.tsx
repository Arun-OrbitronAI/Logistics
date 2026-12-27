import {
  type DashboardDocument,
  defineWidget,
  type PlacementSize,
  SCHEMA_VERSION,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import {
  areaChartWidget,
  barChartWidget,
  CATEGORY_CHART_DEFAULT_SIZE,
  DATA_TABLE_DEFAULT_SIZE,
  DONUT_CHART_DEFAULT_SIZE,
  dataTableWidget,
  donutChartWidget,
  lineChartWidget,
  STAT_CARD_DEFAULT_SIZE,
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

const WEEKS: [string, { opened: number; done: number }][] = [
  ["Week 1", { opened: 14, done: 9 }],
  ["Week 2", { opened: 11, done: 13 }],
  ["Week 3", { opened: 18, done: 12 }],
  ["Week 4", { opened: 9, done: 16 }],
  ["Week 5", { opened: 15, done: 14 }],
];

const ONE_BY_ONE: PlacementSize = { columns: 1, rows: 1 };

// Each stub Widget, and the size of its Placement on the stub Tab.
const stubs: { widget: Widget; size: PlacementSize }[] = [
  {
    widget: statCardWidget({
      id: "open-tasks",
      meta: { title: "Open tasks", description: "Tasks not yet done." },
      comparisonLabel: "since yesterday",
      dataFetcher: async ({ signal }) => {
        await wait(400, signal);
        return { value: 12, previous: 9 };
      },
    }),
    size: STAT_CARD_DEFAULT_SIZE,
  },
  {
    widget: defineWidget({
      id: "tasks-done",
      meta: { title: "Tasks done", description: "Refreshed every 5 seconds." },
      defaultSize: ONE_BY_ONE,
      pollingIntervalMs: 5000,
      dataFetcher: async ({ signal }) => {
        await wait(400, signal);
        polls += 1;
        return { value: String(polls), caption: "fetches so far, every 5 s" };
      },
      loadComponent: async () => Figure,
    }),
    size: ONE_BY_ONE,
  },
  {
    widget: defineWidget({
      id: "overdue-tasks",
      meta: { title: "Overdue tasks", description: "Tasks past their date." },
      defaultSize: ONE_BY_ONE,
      dataFetcher: async () => [] as string[],
      isEmpty: (data) => data.length === 0,
      loadComponent: async () =>
        function Overdue({ data }: { data: string[] }) {
          return <p>{data.join(", ")}</p>;
        },
    }),
    size: ONE_BY_ONE,
  },
  {
    widget: defineWidget({
      id: "task-feed",
      meta: { title: "Task feed", description: "Always fails to load." },
      defaultSize: ONE_BY_ONE,
      dataFetcher: async () => {
        throw new Error("The stub task feed always fails.");
      },
      loadComponent: async () => Figure,
    }),
    size: ONE_BY_ONE,
  },
  {
    widget: dataTableWidget<"user" | "open" | "done">({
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
    size: DATA_TABLE_DEFAULT_SIZE,
  },
  {
    widget: lineChartWidget<"opened" | "done">({
      id: "tasks-over-time",
      meta: { title: "Tasks over time", description: "Opened and done." },
      series: [
        { key: "opened", label: "Opened" },
        { key: "done", label: "Done" },
      ],
      categoryLabel: "Week",
      dataFetcher: async ({ signal }) => {
        await wait(400, signal);
        return {
          categories: WEEKS.map(([label, values]) => ({ label, values })),
        };
      },
    }),
    size: CATEGORY_CHART_DEFAULT_SIZE,
  },
  {
    widget: donutChartWidget<"open" | "done" | "overdue">({
      id: "tasks-by-status",
      meta: { title: "Tasks by status", description: "Every Task's status." },
      series: [
        { key: "open", label: "Open" },
        { key: "done", label: "Done" },
        { key: "overdue", label: "Overdue" },
      ],
      dataFetcher: async ({ signal }) => {
        await wait(400, signal);
        return { values: { open: 12, done: 31, overdue: 3 } };
      },
    }),
    size: DONUT_CHART_DEFAULT_SIZE,
  },
  {
    widget: barChartWidget<"open" | "done">({
      id: "tasks-by-user-chart",
      meta: {
        title: "Open and done by User",
        description: "Each User's Tasks.",
      },
      series: [
        { key: "open", label: "Open" },
        { key: "done", label: "Done" },
      ],
      categoryLabel: "User",
      dataFetcher: async ({ signal }) => {
        await wait(400, signal);
        return {
          categories: [
            { label: "Ada Admin", values: { open: 4, done: 31 } },
            { label: "Mo Member", values: { open: 8, done: 25 } },
            { label: "Sam Member", values: { open: 0, done: 17 } },
          ],
        };
      },
    }),
    size: CATEGORY_CHART_DEFAULT_SIZE,
  },
  {
    widget: areaChartWidget<"young" | "old">({
      id: "open-tasks-by-age",
      meta: { title: "Task age", description: "Stacked by age." },
      series: [
        { key: "young", label: "Under a week" },
        { key: "old", label: "Over a week" },
      ],
      categoryLabel: "Week",
      dataFetcher: async ({ signal }) => {
        await wait(400, signal);
        return {
          categories: WEEKS.map(([label, { opened, done }]) => ({
            label,
            values: { young: opened, old: done / 2 },
          })),
        };
      },
    }),
    size: CATEGORY_CHART_DEFAULT_SIZE,
  },
];

export const stubWidgets = stubs.map((stub) => stub.widget);

export const stubDocument: DashboardDocument = {
  schemaVersion: SCHEMA_VERSION,
  activeTabId: "overview",
  tabs: [
    {
      id: "overview",
      name: "Overview",
      templateId: null,
      edited: false,
      placements: stubs.map(({ widget, size }) => ({
        id: `overview-${widget.id}`,
        widgetId: widget.id,
        size,
      })),
    },
  ],
};
