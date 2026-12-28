// Where a drop puts a Movable (issue #40): a pure rule, so tested from its own
// file, as the document model is. A drag drops a Movable among the Movables the
// User sees; a hidden Placement keeps its place.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  createDocument,
  type DashboardDocument,
  movePlacement,
  moveTab,
} from "../src/document";
import { dropTarget } from "../src/moves";

/** `list` with the Movable at `from` taken out and put back at `to`. */
function arrayMove<T>(list: readonly T[], from: number, to: number): T[] {
  const moved = list.filter((_, index) => index !== from);
  moved.splice(to, 0, list[from]);
  return moved;
}

/** A Tab's Placement ids, some of them shown, and one shown one to drop. */
const aDrop = fc
  .uniqueArray(fc.integer({ min: 0, max: 99 }), { minLength: 1, maxLength: 8 })
  .chain((numbers) => {
    const ids = numbers.map((number) => `placement-${number}`);
    return fc.subarray(ids, { minLength: 1 }).chain((shown) =>
      fc.record({
        ids: fc.constant(ids),
        shown: fc.constant(shown),
        from: fc.nat({ max: shown.length - 1 }),
        to: fc.nat({ max: shown.length - 1 }),
      })
    );
  });

function oneTab(ids: readonly string[]): DashboardDocument {
  const document = createDocument({ id: "tab", name: "Tab" });
  document.tabs[0].placements = ids.map((id) => ({
    id,
    widgetId: "widget",
    size: { columns: 1, rows: 1 },
  }));
  return document;
}

describe("dropTarget", () => {
  it("puts a dropped Placement where it was dropped among those shown, the hidden ones in their order", () => {
    fc.assert(
      fc.property(aDrop, ({ ids, shown, from, to }) => {
        fc.pre(from !== to);
        const id = shown[from];
        const target = dropTarget({ ids, shown }, id, to);
        const moved = movePlacement(oneTab(ids), {
          placementId: id,
          toTabId: "tab",
          toIndex: target as number,
        }).tabs[0].placements.map((placement) => placement.id);
        expect(moved.filter((each) => shown.includes(each))).toEqual(
          arrayMove(shown, from, to)
        );
        expect(moved.filter((each) => !shown.includes(each))).toEqual(
          ids.filter((each) => !shown.includes(each))
        );
      })
    );
  });

  it("puts a dropped Tab where it was dropped on the tab bar", () => {
    fc.assert(
      fc.property(aDrop, ({ shown, from, to }) => {
        let document = createDocument({ id: shown[0], name: "Tab" });
        for (const id of shown.slice(1)) {
          document = {
            ...document,
            tabs: [...document.tabs, { ...document.tabs[0], id }],
          };
        }
        fc.pre(from !== to);
        const target = dropTarget({ ids: shown, shown }, shown[from], to);
        const moved = moveTab(document, shown[from], target as number);
        expect(moved.tabs.map(({ id }) => id)).toEqual(
          arrayMove(shown, from, to)
        );
      })
    );
  });

  it("says a drop where the Movable is changes nothing, and counts in the list with it", () => {
    fc.assert(
      fc.property(aDrop, ({ ids, shown, from }) => {
        expect(dropTarget({ ids, shown }, shown[from], from)).toBeNull();
      })
    );
    const list = { ids: ["a", "hidden", "b"], shown: ["a", "b"] };
    expect(dropTarget(list, "b", 1)).toBeNull();
    expect(dropTarget(list, "a", 1)).toBe(2);
    expect(dropTarget(list, "b", 0)).toBe(0);
  });
});
