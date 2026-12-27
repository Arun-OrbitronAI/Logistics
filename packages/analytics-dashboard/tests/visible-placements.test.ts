// Revoked Placements in the document model (issue #31, ADR 0009): hidden
// from the Layout, never taken out of the Dashboard document.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addPlacements,
  createDocument,
  type DashboardDocument,
  type Placement,
  removePlacement,
  type Tab,
  visiblePlacements,
} from "../src/document";

const WIDGETS = ["revenue", "costs", "orders", "stock"];

function placement(id: string, widgetId: string): Placement {
  return { id, widgetId, size: { columns: 1, rows: 1 } };
}

/** A one-Tab document of Placements of the Widgets named, in order. */
function documentOf(widgetIds: string[]): DashboardDocument {
  return addPlacements(
    createDocument({ id: "a", name: "A" }),
    "a",
    widgetIds.map((widgetId, index) => placement(`p${index}`, widgetId))
  );
}

const tabOf = (widgetIds: string[]): Tab => documentOf(widgetIds).tabs[0];

const layout = fc.array(fc.constantFrom(...WIDGETS), { maxLength: 12 });
const access = fc.subarray(WIDGETS);
const allows = (permitted: string[]) => (widgetId: string) =>
  permitted.includes(widgetId);

describe("the Placements a User may see", () => {
  it("are the Tab's, in order, without the revoked ones", () => {
    const tab = tabOf(["revenue", "costs", "orders", "costs"]);

    expect(
      visiblePlacements(tab, allows(["revenue", "orders"])).map(({ id }) => id)
    ).toEqual(["p0", "p2"]);
    expect(visiblePlacements(tab, () => true)).toEqual(tab.placements);
    expect(visiblePlacements(tab, () => false)).toEqual([]);
  });

  it("are the permitted ones of any Layout, in its order", () => {
    fc.assert(
      fc.property(layout, access, (widgetIds, permitted) => {
        const tab = tabOf(widgetIds);
        const visible = visiblePlacements(tab, allows(permitted));

        expect(visible).toEqual(
          tab.placements.filter(({ widgetId }) => permitted.includes(widgetId))
        );
      })
    );
  });

  it("leave the Tab as it was, so the Layout returns with access", () => {
    fc.assert(
      fc.property(layout, access, (widgetIds, permitted) => {
        const tab = tabOf(widgetIds);
        visiblePlacements(tab, allows(permitted));

        expect(tab).toEqual(tabOf(widgetIds));
        expect(visiblePlacements(tab, () => true)).toEqual(tab.placements);
      })
    );
  });

  it("keep every revoked Placement through removing a visible one", () => {
    fc.assert(
      fc.property(layout, access, fc.nat(), (widgetIds, permitted, pick) => {
        const full = documentOf(widgetIds);
        const visible = visiblePlacements(full.tabs[0], allows(permitted));
        if (visible.length === 0) return;
        const removed = visible[pick % visible.length];

        const after = removePlacement(full, removed.id).tabs[0];

        expect(after.placements).toEqual(
          full.tabs[0].placements.filter(({ id }) => id !== removed.id)
        );
      })
    );
  });
});
