import { useLanguage } from "@arun-orbitronai/analytics-dashboard";
import type { ReactElement } from "react";
import { CartesianGrid, XAxis, YAxis } from "recharts";
import type { ChartTable } from "./chart-container";
import { legendAndTooltip, seriesCells, useChart } from "./chart-container";
import type {
  CategoryChart,
  CategoryChartData,
  ChartCategory,
  RegisteredCategoryChart,
} from "./charts";

/** The Line, Bar or Area chart to draw, in the Dashboard's language. */
export function useCategoryChart<TKey extends string>(
  registered: RegisteredCategoryChart<TKey>
): CategoryChart<TKey> {
  const { messages } = useLanguage();
  const categoryLabel = registered.categoryLabel ?? messages.category;
  return { ...useChart(registered), categoryLabel };
}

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
      cells: seriesCells(chart, category.values),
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
