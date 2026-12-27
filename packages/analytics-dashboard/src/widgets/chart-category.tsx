import type { ReactElement } from "react";
import { CartesianGrid, XAxis, YAxis } from "recharts";
import type { ChartTable } from "./chart-container";
import { legendAndTooltip } from "./chart-container";
import type { CategoryChart, CategoryChartData, ChartCategory } from "./charts";

/** How Recharts reads one Series' value from a category. */
export function seriesValue<TKey extends string>(key: TKey) {
  return (category: ChartCategory<TKey>) => category.values[key];
}

/** The categories as a table: a row per category, a column per Series. */
export function categoryTable<TKey extends string>(
  chart: CategoryChart<TKey>,
  data: CategoryChartData<TKey>
): ChartTable {
  return {
    rowHeading: chart.categoryLabel,
    rows: data.categories.map((category, index) => ({
      key: String(index),
      heading: category.label,
      cells: Object.fromEntries(
        chart.series.map(({ key }) => [key, chart.format(category.values[key])])
      ),
    })),
  };
}

/** The axes, gridlines, legend and tooltip of a Line, Bar or Area chart, in
 * the theme's tokens. */
export function categoryAxes(chart: CategoryChart): ReactElement[] {
  return [
    <CartesianGrid key="grid" stroke="var(--ad-border)" />,
    <XAxis
      key="x"
      dataKey="label"
      stroke="var(--ad-border)"
      tick={{ fill: "var(--ad-muted-foreground)" }}
    />,
    <YAxis
      key="y"
      width="auto"
      tickFormatter={(value: number) => chart.format(value)}
      stroke="var(--ad-border)"
      tick={{ fill: "var(--ad-muted-foreground)" }}
    />,
    ...legendAndTooltip(chart),
  ];
}
