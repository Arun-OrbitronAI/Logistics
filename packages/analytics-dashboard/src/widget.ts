import type { ComponentType } from "react";
import type { PlacementSize } from "./document";

/** What a Widget's `dataFetcher` is told about the request (ADR 0010). */
export type FetchContext = {
  /** Aborted when the request is no longer wanted: pass it to `fetch`. */
  signal: AbortSignal;
  /** The ID of the Widget whose data is asked for. */
  widgetId: string;
  /** The Placement that asks, to attribute the request. */
  placementId: string;
};

/** The props a Widget's component receives: only its loaded data. */
export type WidgetProps<TData> = { data: TData };

/** What a Product passes to `defineWidget`. */
export type WidgetDefinition<TData> = {
  /** Permanent: lowercase letters, digits and single hyphens. */
  id: string;
  /** Already in the User's language. */
  meta: { title: string; description: string };
  /** Loads the data, on mount, on refresh and on the polling interval. */
  dataFetcher: (context: FetchContext) => Promise<TData>;
  /** When it says yes, the Frame shows the empty state instead. */
  isEmpty?: (data: TData) => boolean;
  /** How many Layout columns and rows a new Placement spans. */
  defaultSize: PlacementSize;
  /** Refetch every so many milliseconds; at least 5000. */
  pollingIntervalMs?: number;
  /** Loaded alongside the first data, so it may be a dynamic import. */
  loadComponent: () => Promise<ComponentType<WidgetProps<TData>>>;
};

declare const opaque: unique symbol;

/** A registered Widget. Only the framework reads what it holds. */
export type Widget = { readonly id: string; readonly [opaque]: true };

/** What the framework reads from a Widget. */
export type RegisteredWidget = Omit<
  WidgetDefinition<unknown>,
  "loadComponent"
> & {
  /** Loads the component once; a failed load is tried again next time. */
  component: () => Promise<ComponentType<WidgetProps<unknown>>>;
};

export const MIN_POLLING_INTERVAL_MS = 5000;
/** The longest delay `setInterval` keeps; a longer one fires at once. */
const MAX_POLLING_INTERVAL_MS = 2_147_483_647;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const definitions = new WeakMap<Widget, RegisteredWidget>();

function once<T>(load: () => Promise<T>): () => Promise<T> {
  let loading: Promise<T> | null = null;
  return () => {
    loading ??= load().catch((error: unknown) => {
      loading = null;
      throw error;
    });
    return loading;
  };
}

/**
 * Registers a Widget. Throws on an ID that is not lowercase letters, digits
 * and single hyphens, or a polling interval under five seconds or longer
 * than a timer can wait.
 */
export function defineWidget<TData>(
  definition: WidgetDefinition<TData>
): Widget {
  if (!ID.test(definition.id)) {
    throw new Error(
      `Widget ID "${definition.id}" must be lowercase letters, digits and single hyphens.`
    );
  }
  const interval = definition.pollingIntervalMs;
  if (
    interval !== undefined &&
    !(
      interval >= MIN_POLLING_INTERVAL_MS && interval <= MAX_POLLING_INTERVAL_MS
    )
  ) {
    throw new Error(
      `Widget "${definition.id}" polls every ${interval} ms: it must be from ${MIN_POLLING_INTERVAL_MS} to ${MAX_POLLING_INTERVAL_MS}.`
    );
  }
  const { loadComponent, ...rest } = definition;
  const widget = Object.freeze({ id: definition.id }) as Widget;
  definitions.set(widget, {
    ...(rest as Omit<WidgetDefinition<unknown>, "loadComponent">),
    component: once(loadComponent) as RegisteredWidget["component"],
  });
  return widget;
}

/**
 * The Widgets a Product passed, by ID. Throws on two with one ID, or on one
 * `defineWidget` did not make.
 */
export function registerWidgets(
  widgets: readonly Widget[]
): Map<string, RegisteredWidget> {
  const registry = new Map<string, RegisteredWidget>();
  for (const widget of widgets) {
    const definition = definitions.get(widget);
    if (!definition) {
      throw new Error("Register each Widget with defineWidget.");
    }
    if (registry.has(definition.id)) {
      throw new Error(`Two Widgets have the ID "${definition.id}".`);
    }
    registry.set(definition.id, definition);
  }
  return registry;
}

/**
 * The registered Widgets the Product permits, by ID, in the order it
 * registered them: the Catalog, and the Widgets a Placement may show.
 */
export function permittedWidgets(
  registry: ReadonlyMap<string, RegisteredWidget>,
  canAccessWidget: (widgetId: string) => boolean
): Map<string, RegisteredWidget> {
  return new Map(
    [...registry].filter(([widgetId]) => canAccessWidget(widgetId))
  );
}
