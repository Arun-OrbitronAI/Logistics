import { Area, AreaChart } from "recharts";
import { categoryAxes, categoryTable, seriesValue } from "./chart-category";
import { ChartContainer } from "./chart-container";
import type { CategoryChart, CategoryChartData } from "./charts";

/** An AreaChart's component: each Series' area stacked on the one before. */
export function areaChart<TKey extends string>(chart: CategoryChart<TKey>) {
  return function AreaChartShown({ data }: { data: CategoryChartData<TKey> }) {
    return (
      <ChartContainer chart={chart} table={categoryTable(chart, data)}>
        <AreaChart data={data.categories} accessibilityLayer={false}>
          {categoryAxes(chart)}
          {chart.series.map((series) => (
            <Area
              key={series.key}
              dataKey={seriesValue(series.key)}
              name={series.label}
              stackId="stack"
              stroke={series.colour}
              fill={series.colour}
              fillOpacity={0.35}
            />
          ))}
        </AreaChart>
      </ChartContainer>
    );
  };
}
