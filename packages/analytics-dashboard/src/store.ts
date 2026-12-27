import type { ComponentType } from "react";
import { createStore } from "zustand/vanilla";
import type { DashboardDocument } from "./document";
import type { WidgetProps } from "./widget";

/** A Placement's data and component, once both have loaded. */
export type Loaded = {
  data: unknown;
  Component: ComponentType<WidgetProps<unknown>>;
};

/**
 * What a Placement's Frame knows about its data. Kept in the store, not the
 * Frame, so a Tab shown again starts from its last data.
 */
export type PlacementResult = {
  loaded: Loaded | null;
  /**
   * The last fetch failed, and no fetch has started since. With `loaded`, the
   * data shown is stale.
   */
  failed: boolean;
  fetching: boolean;
  /** When the data shown arrived, in milliseconds since the epoch. */
  refreshedAt: number | null;
};

/** A Placement about to make its first fetch. */
export const NOT_FETCHED: PlacementResult = {
  loaded: null,
  failed: false,
  fetching: true,
  refreshedAt: null,
};

export type DashboardState = {
  document: DashboardDocument;
  results: Record<string, PlacementResult>;
  fetchStarted: (placementId: string) => void;
  fetchSucceeded: (placementId: string, loaded: Loaded, at: number) => void;
  fetchFailed: (placementId: string) => void;
  /** The Widget's component threw while rendering its data. */
  renderFailed: (placementId: string) => void;
};

/** One store per Dashboard instance, so two Dashboards share nothing. */
export function createDashboardStore(document: DashboardDocument) {
  return createStore<DashboardState>()((set) => {
    const update = (placementId: string, change: Partial<PlacementResult>) =>
      set(({ results }) => ({
        results: {
          ...results,
          [placementId]: {
            ...(results[placementId] ?? NOT_FETCHED),
            ...change,
          },
        },
      }));
    return {
      document,
      results: {},
      fetchStarted: (placementId) =>
        update(placementId, { fetching: true, failed: false }),
      fetchSucceeded: (placementId, loaded, at) =>
        update(placementId, {
          loaded,
          failed: false,
          fetching: false,
          refreshedAt: at,
        }),
      fetchFailed: (placementId) =>
        update(placementId, { failed: true, fetching: false }),
      renderFailed: (placementId) =>
        update(placementId, { loaded: null, failed: true, refreshedAt: null }),
    };
  });
}

export type DashboardStore = ReturnType<typeof createDashboardStore>;
