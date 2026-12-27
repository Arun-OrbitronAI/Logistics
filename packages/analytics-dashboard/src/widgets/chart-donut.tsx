import { Pie, PieChart } from "recharts";
import type { Chart } from "./chart";
import { ChartContainer, legendAndTooltip } from "./chart-container";
import type { DonutChartData } from "./charts";

/** A DonutChart's component: a ring with a slice per Series. */
export function donutChart<TKey extends string>(chart: Chart<TKey>) {
  return function DonutChartShown({ data }: { data: DonutChartData<TKey> }) {
    const slices = chart.series.map((series) => ({
      label: series.label,
      value: data.values[series.key],
      fill: series.colour,
    }));
    return (
      <ChartContainer
        chart={chart}
        table={{
          rows: [
            {
              key: chart.title,
              cells: Object.fromEntries(
                chart.series.map(({ key }) => [
                  key,
                  chart.format(data.values[key]),
                ])
              ),
            },
          ],
        }}
      >
        <PieChart accessibilityLayer={false}>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="label"
            innerRadius="55%"
            outerRadius="80%"
            stroke="var(--ad-card)"
            // Show table is the way to the values: no stop inside the image.
            rootTabIndex={-1}
          />
          {legendAndTooltip(chart)}
        </PieChart>
      </ChartContainer>
    );
  };
}
