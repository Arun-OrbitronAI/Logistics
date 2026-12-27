import type {
  PlacementSize,
  WidgetDefinition,
} from "@arun-orbitronai/analytics-dashboard";

/**
 * What every Base Widget factory takes: a Widget's definition without its
 * component, which the factory supplies, and with a default size of its own.
 */
export type BaseWidgetOptions<TData> = Omit<
  WidgetDefinition<TData>,
  "loadComponent" | "defaultSize"
> & {
  /** How many Layout columns and rows a new Placement spans. */
  defaultSize?: PlacementSize;
};

const NUMBER = new Intl.NumberFormat();

/** Formats a value when the Product gives no `formatValue`. */
export function formatNumber(value: number): string {
  return NUMBER.format(value);
}
