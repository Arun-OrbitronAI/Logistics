import { fireEvent, render, screen, within } from "@testing-library/react";
import {
  Dashboard,
  type DashboardDocument,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import { advance, recordingAdapter } from "./saving";
import { settle } from "./stubs";

/**
 * Renders a Dashboard over a recording adapter. Tests that use it run on
 * fake timers, so they can wait out the autosave's pause.
 */
export async function renderEditable(
  widgets: Widget[],
  document: DashboardDocument,
  activeTabId?: string
) {
  const storage = recordingAdapter(document);
  const view = render(
    <Dashboard
      canAccessWidget={() => true}
      widgets={widgets}
      adapter={storage.adapter}
      activeTabId={activeTabId}
    />
  );
  await settle();
  return { storage, view };
}

/** The document stored once the autosave has saved the last edit. */
export async function savedDocument(
  storage: ReturnType<typeof recordingAdapter>
) {
  await advance(1000);
  return storage.stored();
}

export const button = (name: string) => screen.getByRole("button", { name });
export const queryButton = (name: string) =>
  screen.queryByRole("button", { name });
export const click = (name: string) => fireEvent.click(button(name));

/** The names on the tab bar, in order. */
export function tabNames() {
  const bar = screen.getByRole("navigation", { name: "Tabs" });
  return within(bar)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

/** The titles of the shown Tab's Placements, in order. */
export function placementTitles() {
  return screen
    .queryAllByRole("article")
    .map((article) => within(article).getByRole("heading").textContent);
}

/** Two Tabs, "Overview" (shown, holding revenue) and "Orders" (orders). */
export function twoTabs(): DashboardDocument {
  return {
    schemaVersion: 1,
    activeTabId: "overview",
    tabs: [
      {
        id: "overview",
        name: "Overview",
        templateId: null,
        edited: false,
        placements: [
          {
            id: "placement-revenue",
            widgetId: "revenue",
            size: { columns: 1, rows: 1 },
          },
        ],
      },
      {
        id: "orders",
        name: "Orders",
        templateId: null,
        edited: false,
        placements: [
          {
            id: "placement-orders",
            widgetId: "orders",
            size: { columns: 2, rows: 1 },
          },
        ],
      },
    ],
  };
}
