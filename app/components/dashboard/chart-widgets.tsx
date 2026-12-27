import type { Widget } from "@arun-orbitronai/analytics-dashboard";
import {
  areaChartWidget,
  barChartWidget,
  donutChartWidget,
  lineChartWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { HostWidgetId } from "~/modules/dashboards";

// The reference host's chart Widgets, one of each chart Base Widget. Their
// data is made up in the page: the host keeps no history of its tasks to
// chart, and serves no data for them.

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

const WEEKS: [string, { opened: number; done: number }][] = [
  ["Week 1", { opened: 14, done: 9 }],
  ["Week 2", { opened: 11, done: 13 }],
  ["Week 3", { opened: 18, done: 12 }],
  ["Week 4", { opened: 9, done: 16 }],
  ["Week 5", { opened: 15, done: 14 }],
];

export const chartWidgets: Widget[] = [
  lineChartWidget<"opened" | "done">({
    id: HostWidgetId.TasksOverTime,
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
  donutChartWidget<"open" | "done">({
    id: HostWidgetId.TasksByStatus,
    meta: { title: "Tasks by status", description: "Every Task's status." },
    series: [
      { key: "open", label: "Open" },
      { key: "done", label: "Done" },
    ],
    dataFetcher: async ({ signal }) => {
      await wait(400, signal);
      return { values: { open: 12, done: 31 } };
    },
  }),
  barChartWidget<"open" | "done">({
    id: HostWidgetId.TasksByUserChart,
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
  areaChartWidget<"underAWeek" | "overAWeek">({
    id: HostWidgetId.OpenTasksByAge,
    meta: { title: "Task age", description: "Stacked by age." },
    series: [
      { key: "underAWeek", label: "Under a week" },
      { key: "overAWeek", label: "Over a week" },
    ],
    categoryLabel: "Week",
    dataFetcher: async ({ signal }) => {
      await wait(400, signal);
      return {
        categories: WEEKS.map(([label, { opened, done }]) => ({
          label,
          values: { underAWeek: opened, overAWeek: done / 2 },
        })),
      };
    },
  }),
];
