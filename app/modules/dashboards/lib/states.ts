import {
  type DashboardDocument,
  type PlacementSize,
  SCHEMA_VERSION,
} from "@arun-orbitronai/analytics-dashboard";

/**
 * The Widgets of the host's states page, one for each state the Frame draws:
 * each Widget's data fails or arrives as its name says.
 */
export const StateWidgetId = {
  Loading: "state-loading",
  Empty: "state-empty",
  Error: "state-error",
  Stale: "state-stale",
  Ready: "state-ready",
} as const;
export type StateWidgetId = (typeof StateWidgetId)[keyof typeof StateWidgetId];

/** The size of each Widget on the states page: one cell. */
export const STATE_WIDGET_SIZE: PlacementSize = { columns: 1, rows: 1 };

/**
 * The states page's Dashboard document: one Tab with a Placement of each
 * state Widget, in the order the Frame moves through them.
 */
export function statesDocument(): DashboardDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    activeTabId: "states",
    tabs: [
      {
        id: "states",
        name: "Widget states",
        templateId: null,
        edited: false,
        placements: Object.values(StateWidgetId).map((widgetId) => ({
          id: widgetId,
          widgetId,
          size: { ...STATE_WIDGET_SIZE },
        })),
      },
    ],
  };
}
