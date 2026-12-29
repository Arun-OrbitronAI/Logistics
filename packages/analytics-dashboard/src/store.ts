import type { ComponentType } from "react";
import { createStore } from "zustand/vanilla";
import type { SaveStatus } from "./autosave";
import type { DashboardDocument } from "./document";
import type { TabsElsewhere } from "./elsewhere";
import type { StoredDocument } from "./persistence";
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

/**
 * A save refused for a stale Revision, waiting for the User to choose.
 * `stored` is `null` when the Dashboard was deleted elsewhere. `document` is
 * the stored one read, or `null` when there is none this release can read;
 * `tabs` is what it did to the Tabs.
 */
export type Conflict = {
  stored: StoredDocument | null;
  document: DashboardDocument | null;
  tabs: TabsElsewhere;
};

export type DashboardState = {
  /** `null` until the adapter's `load` has answered. */
  document: DashboardDocument | null;
  loadFailed: boolean;
  saveStatus: SaveStatus;
  conflict: Conflict | null;
  /** The document shown was just replaced by one saved elsewhere. */
  updatedElsewhere: boolean;
  results: Record<string, PlacementResult>;
  fetchStarted: (placementId: string) => void;
  fetchSucceeded: (placementId: string, loaded: Loaded, at: number) => void;
  fetchFailed: (placementId: string) => void;
  /** The Widget's component threw while rendering its data. */
  renderFailed: (placementId: string) => void;
};

/** One store per Dashboard instance, so two Dashboards share nothing. */
export function createDashboardStore() {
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
      document: null,
      loadFailed: false,
      // Stryker disable next-line StringLiteral: "idle" and "" both show nothing
      saveStatus: "idle",
      conflict: null,
      updatedElsewhere: false,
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
