import type { Widget } from "@arun-orbitronai/analytics-dashboard";
import {
  areaChartWidget,
  barChartWidget,
  type CategoryChartData,
  type DonutChartData,
  donutChartWidget,
  lineChartWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { HostWidgetId } from "~/modules/dashboards";
import { WEEKS_OF_ACTIVITY } from "~/modules/tasks";
import { fromHost } from "./from-host";

// The reference host's chart Widgets, one of each chart Base Widget, on the
// tasks the signed-in User may see.

type Activity = "opened" | "done";
type Status = "open" | "done";
type SinceOpened = "stillOpen" | "doneSince";

export const chartWidgets: Widget[] = [
  lineChartWidget<Activity>({
    id: HostWidgetId.TasksOverTime,
    meta: {
      title: "Tasks over time",
      description: `Opened and done each week, the last ${WEEKS_OF_ACTIVITY}.`,
    },
    series: [
      { key: "opened", label: "Opened" },
      { key: "done", label: "Done" },
    ],
    categoryLabel: "Week of",
    dataFetcher: fromHost<CategoryChartData<Activity>>(),
  }),
  donutChartWidget<Status>({
    id: HostWidgetId.TasksByStatus,
    meta: { title: "Tasks by status", description: "Open and done tasks." },
    series: [
      { key: "open", label: "Open" },
      { key: "done", label: "Done" },
    ],
    dataFetcher: fromHost<DonutChartData<Status>>(),
  }),
  barChartWidget<Status>({
    id: HostWidgetId.TasksByUserChart,
    meta: {
      title: "Open and done by User",
      description: "Each User's tasks.",
    },
    series: [
      { key: "open", label: "Open" },
      { key: "done", label: "Done" },
    ],
    categoryLabel: "User",
    dataFetcher: fromHost<CategoryChartData<Status>>(),
  }),
  areaChartWidget<SinceOpened>({
    id: HostWidgetId.TasksOpenedByWeek,
    meta: {
      title: "Tasks opened each week",
      description: "Stacked by whether they are done since.",
    },
    series: [
      { key: "stillOpen", label: "Still open" },
      { key: "doneSince", label: "Done since" },
    ],
    categoryLabel: "Week of",
    dataFetcher: fromHost<CategoryChartData<SinceOpened>>(),
  }),
];
