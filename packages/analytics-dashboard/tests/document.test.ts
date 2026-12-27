// The document model is the spec's second test seam (#26, Testing
// Decisions): internal to the package, so tested from its own file.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  activeTab,
  addPlacements,
  addTab,
  createDocument,
  type DashboardDocument,
  movePlacement,
  type Placement,
  removePlacement,
  removeTab,
  SCHEMA_VERSION,
} from "../src/document";

function placement(id: string): Placement {
  return { id, widgetId: `widget-${id}`, size: { columns: 1, rows: 1 } };
}

const ids = (document: DashboardDocument) =>
  document.tabs.map((tab) => tab.placements.map(({ id }) => id));

/** Two Tabs: "a" holds p1 and p2, "b" holds p3. "a" is shown. */
function sample(): DashboardDocument {
  let document = createDocument({ id: "a", name: "A" });
  document = addTab(document, { id: "b", name: "B" });
  document = addPlacements(document, "a", [placement("p1"), placement("p2")]);
  return addPlacements(document, "b", [placement("p3")]);
}

describe("the Dashboard document", () => {
  it("starts with one shown, unedited Tab and no Placements", () => {
    expect(createDocument({ id: "a", name: "A" })).toEqual({
      schemaVersion: SCHEMA_VERSION,
      activeTabId: "a",
      tabs: [
        { id: "a", name: "A", placements: [], templateId: null, edited: false },
      ],
    });
    expect(SCHEMA_VERSION).toBe(1);
  });

  it("appends Placements to one Tab and marks only it edited", () => {
    const document = addPlacements(
      createDocument({ id: "a", name: "A" }),
      "a",
      [placement("p1")]
    );
    const both = addTab(document, { id: "b", name: "B" });

    expect(addPlacements(both, "a", [placement("p2")]).tabs).toEqual([
      { ...both.tabs[0], placements: [placement("p1"), placement("p2")] },
      both.tabs[1],
    ]);
    expect(document.tabs[0].edited).toBe(true);
    expect(both.tabs[1]).toMatchObject({
      placements: [],
      edited: true,
      templateId: null,
    });
  });

  it("removes a Placement from whichever Tab holds it", () => {
    expect(ids(removePlacement(sample(), "p3"))).toEqual([["p1", "p2"], []]);
    expect(ids(removePlacement(sample(), "p1"))).toEqual([["p2"], ["p3"]]);
  });

  it("moves a Placement within a Tab and to another", () => {
    const move = (placementId: string, toTabId: string, toIndex: number) =>
      ids(movePlacement(sample(), { placementId, toTabId, toIndex }));

    expect(move("p1", "a", 1)).toEqual([["p2", "p1"], ["p3"]]);
    expect(move("p2", "a", 0)).toEqual([["p2", "p1"], ["p3"]]);
    expect(move("p1", "b", 0)).toEqual([["p2"], ["p1", "p3"]]);
    expect(move("p1", "b", 1)).toEqual([["p2"], ["p3", "p1"]]);
    expect(move("p1", "b", 99)).toEqual([["p2"], ["p3", "p1"]]);
    expect(move("p3", "a", -5)).toEqual([["p3", "p1", "p2"], []]);
  });

  it("changes nothing for an unknown Placement or Tab", () => {
    const document = sample();

    expect(
      movePlacement(document, { placementId: "nope", toTabId: "a", toIndex: 0 })
    ).toBe(document);
    expect(
      movePlacement(document, {
        placementId: "p1",
        toTabId: "nope",
        toIndex: 0,
      })
    ).toBe(document);
    expect(removePlacement(document, "nope")).toBe(document);
    expect(removeTab(document, "nope")).toBe(document);
  });

  it("removes a Tab, showing the one that took its place", () => {
    const three = addTab(sample(), { id: "c", name: "C" });

    expect(removeTab(three, "a")).toMatchObject({ activeTabId: "b" });
    expect(removeTab(three, "a").tabs.map(({ id }) => id)).toEqual(["b", "c"]);
    expect(removeTab({ ...three, activeTabId: "b" }, "b").activeTabId).toBe(
      "c"
    );
    expect(removeTab({ ...three, activeTabId: "c" }, "c").activeTabId).toBe(
      "b"
    );
    expect(removeTab({ ...three, activeTabId: "c" }, "a").activeTabId).toBe(
      "c"
    );
  });

  it("keeps the last Tab", () => {
    const document = createDocument({ id: "a", name: "A" });

    expect(removeTab(document, "a")).toBe(document);
  });

  it("shows the active Tab, or the first when it is missing", () => {
    expect(activeTab({ ...sample(), activeTabId: "b" }).id).toBe("b");
    expect(activeTab({ ...sample(), activeTabId: "gone" }).id).toBe("a");
  });
});

type Command = (
  document: DashboardDocument,
  fresh: () => string
) => DashboardDocument;

const pick = <T>(items: T[], index: number) => items[index % items.length];
const allPlacements = (document: DashboardDocument) =>
  document.tabs.flatMap((tab) => tab.placements);

const command: fc.Arbitrary<Command> = fc.oneof(
  fc.record({ tab: fc.nat(), count: fc.nat(3) }).map(
    ({ tab, count }): Command =>
      (document, fresh) =>
        addPlacements(
          document,
          pick(document.tabs, tab).id,
          Array.from({ length: count }, () => placement(fresh()))
        )
  ),
  fc
    .record({
      from: fc.nat(),
      tab: fc.nat(),
      toIndex: fc.integer({ min: -2, max: 8 }),
    })
    .map(
      ({ from, tab, toIndex }): Command =>
        (document) => {
          const moved = pick(allPlacements(document), from);
          if (!moved) return document;
          return movePlacement(document, {
            placementId: moved.id,
            toTabId: pick(document.tabs, tab).id,
            toIndex,
          });
        }
    ),
  fc.nat().map(
    (from): Command =>
      (document) => {
        const removed = pick(allPlacements(document), from);
        return removed ? removePlacement(document, removed.id) : document;
      }
  ),
  fc.constant<Command>((document, fresh) =>
    addTab(document, { id: fresh(), name: "Tab" })
  ),
  fc.nat().map(
    (tab): Command =>
      (document) =>
        removeTab(document, pick(document.tabs, tab).id)
  )
);

function run(
  commands: Command[],
  check: (before: DashboardDocument, after: DashboardDocument) => void
) {
  let next = 0;
  const fresh = () => `id-${(next += 1)}`;
  let document = createDocument({ id: fresh(), name: "First" });
  for (const apply of commands) {
    const after = apply(document, fresh);
    check(document, after);
    document = after;
  }
}

describe("the Dashboard document, under any sequence of changes", () => {
  it("always keeps a Tab, and shows one it has", () => {
    fc.assert(
      fc.property(fc.array(command, { maxLength: 30 }), (commands) =>
        run(commands, (_, after) => {
          expect(after.tabs.length).toBeGreaterThan(0);
          expect(after.tabs.map(({ id }) => id)).toContain(after.activeTabId);
        })
      )
    );
  });

  it("never repeats a Placement", () => {
    fc.assert(
      fc.property(fc.array(command, { maxLength: 30 }), (commands) =>
        run(commands, (_, after) => {
          const all = allPlacements(after).map(({ id }) => id);
          expect(new Set(all).size).toBe(all.length);
        })
      )
    );
  });

  it("keeps the same Placements through any move", () => {
    const sorted = (document: DashboardDocument) =>
      [...allPlacements(document)].sort((a, b) => a.id.localeCompare(b.id));
    fc.assert(
      fc.property(
        fc.array(command, { maxLength: 20 }),
        fc.record({
          from: fc.nat(),
          tab: fc.nat(),
          toIndex: fc.integer({ min: -2, max: 8 }),
        }),
        (commands, { from, tab, toIndex }) =>
          run(commands, (_, document) => {
            const moved = pick(allPlacements(document), from);
            if (!moved) return;
            const toTabId = pick(document.tabs, tab).id;
            const after = movePlacement(document, {
              placementId: moved.id,
              toTabId,
              toIndex,
            });
            expect(sorted(after)).toEqual(sorted(document));
            const target = after.tabs.find(({ id }) => id === toTabId);
            const index = target?.placements.findIndex(
              ({ id }) => id === moved.id
            );
            expect(index).toBe(
              Math.min(
                Math.max(toIndex, 0),
                (target?.placements.length ?? 0) - 1
              )
            );
          })
      )
    );
  });
});
