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
