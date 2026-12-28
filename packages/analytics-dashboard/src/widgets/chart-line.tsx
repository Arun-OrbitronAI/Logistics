import { Line, LineChart } from "recharts";
import {
  categoryAxes,
  categoryTable,
  seriesValue,
  useCategoryChart,
} from "./chart-category";
import { ChartContainer } from "./chart-container";
import type { CategoryChartData, RegisteredCategoryChart } from "./charts";

/** A LineChart's component: one line per Series. */
export function lineChart<TKey extends string>(
  registered: RegisteredCategoryChart<TKey>
) {
  return function LineChartShown({ data }: { data: CategoryChartData<TKey> }) {
    const chart = useCategoryChart(registered);
    return (
      <ChartContainer chart={chart} table={categoryTable(chart, data)}>
        <LineChart data={data.categories} accessibilityLayer={false}>
          {categoryAxes(chart)}
          {chart.series.map((series) => (
            <Line
              key={series.key}
              dataKey={seriesValue(series.key)}
              name={series.label}
              stroke={series.colour}
              strokeWidth={2}
            />
          ))}
        </LineChart>
      </ChartContainer>
    );
  };
}
