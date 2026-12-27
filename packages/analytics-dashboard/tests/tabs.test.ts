// The Tab changes Edit mode makes, in the document model: rename, show, a
// new Tab's name, and at least one Tab always left (spec #26, Testing
// Decisions).
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addTab,
  createDocument,
  type DashboardDocument,
  newTabName,
  removeTab,
  renameTab,
  showTab,
} from "../src/document";

/** Two Tabs, "A" (shown) and "B". */
function sample(): DashboardDocument {
  return addTab(createDocument({ id: "a", name: "A" }), { id: "b", name: "B" });
}

describe("renameTab", () => {
  it("renames only that Tab, trimmed, and marks it edited", () => {
    const document = createDocument({ id: "a", name: "A" });
    const both = addTab(document, { id: "b", name: "B" });

    const renamed = renameTab(both, "a", "  Sales ");

    expect(renamed.tabs).toEqual([
      { ...both.tabs[0], name: "Sales", edited: true },
      both.tabs[1],
    ]);
    expect(renamed.activeTabId).toBe("a");
    expect(both.tabs[0].name).toBe("A");
  });

  it("changes nothing for a blank name, the same name, or an unknown Tab", () => {
    const document = sample();

    expect(renameTab(document, "a", " \t ")).toBe(document);
    expect(renameTab(document, "a", " A ")).toBe(document);
    expect(renameTab(document, "gone", "Sales")).toBe(document);
  });
});

describe("showTab", () => {
  it("shows a Tab, changing nothing else", () => {
    const document = sample();

    expect(showTab(document, "b")).toEqual({ ...document, activeTabId: "b" });
  });

  it("changes nothing for the shown Tab or an unknown one", () => {
    const document = sample();

    expect(showTab(document, "a")).toBe(document);
    expect(showTab(document, "gone")).toBe(document);
  });
});

describe("newTabName", () => {
  it("numbers a new Tab after the Tabs there are", () => {
    expect(newTabName(createDocument({ id: "a", name: "A" }))).toBe("Tab 2");
    expect(newTabName(sample())).toBe("Tab 3");
  });

  it("skips a number a Tab already has", () => {
    let document = renameTab(sample(), "b", "Tab 3");
    document = addTab(document, { id: "c", name: "Tab 4" });

    expect(newTabName(document)).toBe("Tab 5");
  });

  it("names a new Tab in the words it is given", () => {
    const document = addTab(sample(), { id: "c", name: "Onglet 3" });

    expect(newTabName(document, (count) => `Onglet ${count}`)).toBe("Onglet 4");
  });

  it("names a new Tab as another when the words give every number one name", () => {
    const document = addTab(sample(), { id: "c", name: "New" });

    expect(newTabName(document, () => "New")).toBe("New");
  });

  it("tries one more number than there are Tabs before it shares a name", () => {
    const document = addTab(sample(), { id: "c", name: "Tab 3" });
    const named = (count: number) => (count < 7 ? "Tab 3" : `Tab ${count}`);

    expect(newTabName(document, named)).toBe("Tab 7");
  });
});

type Step =
  | { kind: "add"; id: string }
  | { kind: "remove"; id: string }
  | { kind: "rename"; id: string; name: string }
  | { kind: "show"; id: string };

const tabId = fc.constantFrom("a", "b", "c", "d");
const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ kind: fc.constant("add" as const), id: tabId }),
  fc.record({ kind: fc.constant("remove" as const), id: tabId }),
  fc.record({
    kind: fc.constant("rename" as const),
    id: tabId,
    name: fc.string(),
  }),
  fc.record({ kind: fc.constant("show" as const), id: tabId })
);

function apply(document: DashboardDocument, next: Step): DashboardDocument {
  if (next.kind === "add") {
    if (document.tabs.some(({ id }) => id === next.id)) return document;
    return addTab(document, { id: next.id, name: newTabName(document) });
  }
  if (next.kind === "remove") return removeTab(document, next.id);
  if (next.kind === "rename") return renameTab(document, next.id, next.name);
  return showTab(document, next.id);
}

describe("any run of Tab changes", () => {
  it("keeps at least one Tab, one of them shown, each with a name", () => {
    fc.assert(
      fc.property(fc.array(step, { maxLength: 30 }), (steps) => {
        const document = steps.reduce(
          apply,
          createDocument({ id: "a", name: "A" })
        );

        expect(document.tabs.length).toBeGreaterThan(0);
        expect(document.tabs.map(({ id }) => id)).toContain(
          document.activeTabId
        );
        for (const tab of document.tabs) expect(tab.name.trim()).not.toBe("");
      })
    );
  });
});
