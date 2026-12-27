import { Bar, BarChart } from "recharts";
import { categoryAxes, categoryTable, seriesValue } from "./chart-category";
import { ChartContainer } from "./chart-container";
import type { CategoryChart, CategoryChartData } from "./charts";

/** A BarChart's component: a bar per Series, side by side per category. */
export function barChart<TKey extends string>(chart: CategoryChart<TKey>) {
  return function BarChartShown({ data }: { data: CategoryChartData<TKey> }) {
    return (
      <ChartContainer chart={chart} table={categoryTable(chart, data)}>
        <BarChart data={data.categories} accessibilityLayer={false}>
          {categoryAxes(chart)}
          {chart.series.map((series) => (
            <Bar
              key={series.key}
              dataKey={seriesValue(series.key)}
              name={series.label}
              fill={series.colour}
            />
          ))}
        </BarChart>
      </ChartContainer>
    );
  };
}
