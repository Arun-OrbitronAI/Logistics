import {
  type PlacementSize,
  type Widget,
  type WidgetProps,
} from "@arun-orbitronai/analytics-dashboard";
import type { ComponentType } from "react";
import {
  type Chart,
  type ChartOptions,
  chartWidget,
  type RegisteredChart,
} from "./chart";

// Each factory imports its chart only when the Widget's component first
// loads, so Recharts reaches a Product only if it registers a chart.

/** One category of a Line, Bar or Area chart: its label and each value. */
export type ChartCategory<TKey extends string = string> = {
  label: string;
  /** One value for each Series, by its key. */
  values: Readonly<Record<TKey, number>>;
};

/** A Line, Bar or Area chart's data: its categories, in order. */
export type CategoryChartData<TKey extends string = string> = {
  categories: readonly ChartCategory<TKey>[];
};

/** What a line, bar or area chart takes: a chart's options and its category label. */
export type CategoryChartOptions<TKey extends string> = ChartOptions<
  CategoryChartData<TKey>,
  TKey
> & {
  /** The heading of the table's column of category labels. */
  categoryLabel?: string;
};

/** A Line, Bar or Area chart as its lazily loaded component draws it. */
export type CategoryChart<TKey extends string = string> = Chart<TKey> & {
  categoryLabel: string;
};

/** A Line, Bar or Area chart as registered. */
export type RegisteredCategoryChart<TKey extends string = string> =
  RegisteredChart<TKey> & { categoryLabel?: string };

/** A DonutChart's data: one value for each Series, by its key. */
export type DonutChartData<TKey extends string = string> = {
  values: Readonly<Record<TKey, number>>;
};

/** What `donutChartWidget` takes: a chart's options. */
export type DonutChartOptions<TKey extends string> = ChartOptions<
  DonutChartData<TKey>,
  TKey
>;

/** The size of a new Line, Bar or Area chart Placement by default. */
export const CATEGORY_CHART_DEFAULT_SIZE: PlacementSize = {
  columns: 2,
  rows: 2,
};

/** The size of a new DonutChart Placement by default. */
export const DONUT_CHART_DEFAULT_SIZE: PlacementSize = { columns: 1, rows: 2 };

/** The component of a Line, Bar or Area chart, from its lazy chunk. */
type CategoryChartComponent = <TKey extends string>(
  chart: RegisteredCategoryChart<TKey>
) => ComponentType<WidgetProps<CategoryChartData<TKey>>>;

function categoryChartWidget<TKey extends string>(
  load: () => Promise<CategoryChartComponent>,
  { categoryLabel, ...options }: CategoryChartOptions<TKey>
): Widget {
  return chartWidget(
    {
      defaultSize: CATEGORY_CHART_DEFAULT_SIZE,
      isEmpty: (data) => data.categories.length === 0,
    },
    options,
    async (chart) => (await load())({ ...chart, categoryLabel })
  );
}

/** A Base Widget that draws each Series as a line across its categories. */
export function lineChartWidget<TKey extends string>(
  options: CategoryChartOptions<TKey>
): Widget {
  return categoryChartWidget(
    () => import("./chart-line").then((chunk) => chunk.lineChart),
    options
  );
}

/** A Base Widget that draws each Series as bars, side by side per category. */
export function barChartWidget<TKey extends string>(
  options: CategoryChartOptions<TKey>
): Widget {
  return categoryChartWidget(
    () => import("./chart-bar").then((chunk) => chunk.barChart),
    options
  );
}

/** A Base Widget that stacks each Series' area on the one before it. */
export function areaChartWidget<TKey extends string>(
  options: CategoryChartOptions<TKey>
): Widget {
  return categoryChartWidget(
    () => import("./chart-area").then((chunk) => chunk.areaChart),
    options
  );
}

/** A Base Widget that shows each Series' share of the whole as a ring. */
export function donutChartWidget<TKey extends string>(
  options: DonutChartOptions<TKey>
): Widget {
  return chartWidget(
    {
      defaultSize: DONUT_CHART_DEFAULT_SIZE,
      isEmpty: (data) =>
        options.series.every(({ key }) => !(data.values[key] > 0)),
    },
    options,
    async (chart) => {
      const { donutChart } = await import("./chart-donut");
      return donutChart(chart);
    }
  );
}
