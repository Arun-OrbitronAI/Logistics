import {
  defineWidget,
  type Widget,
  type WidgetProps,
} from "@arun-orbitronai/analytics-dashboard";
import type { ComponentType } from "react";
import type { BaseWidgetOptions } from "./base";

/** One Series a chart draws, declared when the Widget is registered. */
export type ChartSeries<TKey extends string = string> = {
  /** The key its values have in the data. */
  key: TKey;
  label: string;
};

/** Each Series' colour, in order: the five chart tokens (ADR 0011). */
const SERIES_COLOURS = [
  "var(--ad-chart-1)",
  "var(--ad-chart-2)",
  "var(--ad-chart-3)",
  "var(--ad-chart-4)",
  "var(--ad-chart-5)",
];

/** The most Series one chart takes: one for each chart token. */
export const MAX_SERIES = SERIES_COLOURS.length;

/** What every chart Base Widget factory takes. */
export type ChartOptions<
  TData,
  TKey extends string,
> = BaseWidgetOptions<TData> & {
  /** In order; the first is drawn in `--ad-chart-1`, and so on. One to five. */
  series: readonly ChartSeries<TKey>[];
  /** Formats every value the chart and its table show. */
  formatValue?: (value: number) => string;
  /** The label of the toggle that shows the chart's values as a table. */
  showTableLabel?: string;
};

/** A chart as its lazily loaded component draws it. */
export type Chart<TKey extends string = string> = {
  title: string;
  series: readonly (ChartSeries<TKey> & { colour: string })[];
  format: (value: number) => string;
  showTableLabel: string;
};

/** A chart as registered: without the label and format the Product left out. */
export type RegisteredChart<TKey extends string = string> = Omit<
  Chart<TKey>,
  "format" | "showTableLabel"
> &
  Partial<Pick<Chart<TKey>, "format" | "showTableLabel">>;

/** The Recharts-free part of a chart Base Widget: its registration. */
export function chartWidget<TData, TKey extends string>(
  defaults: Pick<
    Required<ChartOptions<TData, TKey>>,
    "defaultSize" | "isEmpty"
  >,
  {
    series,
    formatValue,
    showTableLabel,
    defaultSize = defaults.defaultSize,
    isEmpty = defaults.isEmpty,
    ...definition
  }: ChartOptions<TData, TKey>,
  load: (
    chart: RegisteredChart<TKey>
  ) => Promise<ComponentType<WidgetProps<TData>>>
): Widget {
  if (series.length === 0 || series.length > MAX_SERIES) {
    throw new Error(
      `Widget "${definition.id}" has ${series.length} series: a chart takes from 1 to ${MAX_SERIES}.`
    );
  }
  const keys = new Set<string>();
  for (const { key } of series) {
    if (keys.has(key)) {
      throw new Error(
        `Widget "${definition.id}" has two series with the key "${key}".`
      );
    }
    keys.add(key);
  }
  const chart: RegisteredChart<TKey> = {
    title: definition.meta.title,
    series: series.map((one, index) => ({
      ...one,
      colour: SERIES_COLOURS[index],
    })),
    format: formatValue,
    showTableLabel,
  };
  return defineWidget<TData>({
    ...definition,
    defaultSize,
    isEmpty,
    loadComponent: () => load(chart),
  });
}
