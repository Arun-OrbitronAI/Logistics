import { useLanguage } from "@arun-orbitronai/analytics-dashboard";
import { type ReactElement, useState } from "react";
import { Legend, ResponsiveContainer, Tooltip } from "recharts";
import type { Chart, RegisteredChart } from "./chart";

/** The chart to draw, with what was left out in the Dashboard's language. */
export function useChart<TKey extends string>(
  registered: RegisteredChart<TKey>
): Chart<TKey> {
  const { messages, formatNumber } = useLanguage();
  return {
    ...registered,
    format: registered.format ?? formatNumber,
    showTableLabel: registered.showTableLabel ?? messages.showTable,
  };
}

/** One row of a chart's table: its heading, if any, and a cell per Series. */
export type ChartTableRow = {
  key: string;
  heading?: string;
  /** Each Series' cell, by the Series' key. */
  cells: Readonly<Record<string, string>>;
};

/** A chart's values as a table: a column per Series. */
export type ChartTable = {
  /** The heading over the rows' headings, when the rows have them. */
  rowHeading?: string;
  rows: readonly ChartTableRow[];
};

/** Each Series' value, formatted, by the Series' key: one row's cells. */
export function seriesCells<TKey extends string>(
  chart: Chart<TKey>,
  values: Readonly<Record<TKey, number>>
): Record<string, string> {
  return Object.fromEntries(
    chart.series.map(({ key }) => [key, chart.format(values[key])])
  );
}

// Recharts measures nothing in jsdom or before the first layout; it draws at
// this size until it can measure its container.
const INITIAL_SIZE = { width: 480, height: 240 };

/** The legend and tooltip every chart has, styled by the theme's tokens. */
export function legendAndTooltip(chart: Chart): ReactElement[] {
  return [
    <Legend
      key="legend"
      // In the order the Series were declared, not by label.
      itemSorter={null}
      formatter={(label) => (
        <span className="ad:text-ad-card-foreground">{label}</span>
      )}
    />,
    <Tooltip
      key="tooltip"
      formatter={(value) => chart.format(Number(value))}
      contentStyle={{
        background: "var(--ad-popover)",
        color: "var(--ad-popover-foreground)",
        border: "1px solid var(--ad-border)",
        borderRadius: "var(--ad-radius)",
      }}
    />,
  ];
}

function Row({ chart, row }: { chart: Chart; row: ChartTableRow }) {
  return (
    <tr className="ad:border-b ad:border-ad-border">
      {row.heading !== undefined && (
        <th
          scope="row"
          className="ad:py-1 ad:pe-2 ad:text-start ad:font-normal"
        >
          {row.heading}
        </th>
      )}
      {chart.series.map((series) => (
        <td
          key={series.key}
          className="ad:py-1 ad:pe-2 ad:text-start ad:tabular-nums"
        >
          {row.cells[series.key]}
        </td>
      ))}
    </tr>
  );
}

function Table({ chart, table }: { chart: Chart; table: ChartTable }) {
  return (
    <div className="ad:min-h-0 ad:flex-1 ad:overflow-auto">
      <table aria-label={chart.title} className="ad:w-full ad:text-sm">
        <thead>
          <tr className="ad:border-b ad:border-ad-border">
            {table.rowHeading !== undefined && (
              <th
                scope="col"
                className="ad:py-1 ad:pe-2 ad:text-start ad:font-medium"
              >
                {table.rowHeading}
              </th>
            )}
            {chart.series.map((series) => (
              <th
                key={series.key}
                scope="col"
                className="ad:py-1 ad:pe-2 ad:text-start ad:font-medium"
              >
                {series.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <Row key={row.key} chart={chart} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * What every chart Base Widget draws its chart in: an image labelled with the
 * Widget's title, and a *Show table* toggle that shows its values instead
 * (ADR 0017). Each chart turns Recharts' keyboard layer off.
 */
export function ChartContainer({
  chart,
  table,
  children,
}: {
  chart: Chart;
  table: ChartTable;
  children: ReactElement;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <div className="ad:flex ad:h-full ad:flex-col ad:gap-2">
      <div className="ad:flex ad:justify-end">
        <button
          type="button"
          aria-pressed={showTable}
          onClick={() => setShowTable(!showTable)}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-2 ad:text-xs ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2 ad:aria-pressed:bg-ad-accent ad:aria-pressed:text-ad-accent-foreground"
        >
          {chart.showTableLabel}
        </button>
      </div>
      {showTable ? (
        <Table chart={chart} table={table} />
      ) : (
        <div
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an <img> cannot hold the chart's SVG
          role="img"
          aria-label={chart.title}
          className="ad:min-h-48 ad:flex-1 ad:text-xs"
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={INITIAL_SIZE}
          >
            {children}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
