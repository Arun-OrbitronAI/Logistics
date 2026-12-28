import { Pie, PieChart } from "recharts";
import type { RegisteredChart } from "./chart";
import {
  ChartContainer,
  legendAndTooltip,
  seriesCells,
  useChart,
} from "./chart-container";
import type { DonutChartData } from "./charts";

/** A DonutChart's component: a ring with a slice per Series. */
export function donutChart<TKey extends string>(
  registered: RegisteredChart<TKey>
) {
  return function DonutChartShown({ data }: { data: DonutChartData<TKey> }) {
    const chart = useChart(registered);
    const slices = chart.series.map((series) => ({
      label: series.label,
      value: data.values[series.key],
      fill: series.colour,
    }));
    return (
      <ChartContainer
        chart={chart}
        table={{
          rows: [{ key: chart.title, cells: seriesCells(chart, data.values) }],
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
            // No keyboard stop inside the image (ADR 0017).
            rootTabIndex={-1}
          />
          {legendAndTooltip(chart)}
        </PieChart>
      </ChartContainer>
    );
  };
}
