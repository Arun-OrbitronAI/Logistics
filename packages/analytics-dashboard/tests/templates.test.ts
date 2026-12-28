// Merging Templates into a Dashboard document (ADR 0009) is part of the
// document model, the spec's second test seam (#26, Testing Decisions):
// internal to the package, so tested from its own file.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addPlacements,
  type DashboardDocument,
  removeTab,
  renameTab,
  SCHEMA_VERSION,
  type Tab,
} from "../src/document";
import { readDocument } from "../src/read-document";
import {
  documentFromTemplates,
  mergeTemplates,
  type Template,
} from "../src/templates";

function template(id: string, revision = "1", ...widgetIds: string[]) {
  return {
    id,
    revision,
    name: `Name of ${id}`,
    placements: (widgetIds.length > 0 ? widgetIds : [`${id}-widget`]).map(
      (widgetId) => ({ widgetId, size: { columns: 2, rows: 1 } as const })
    ),
  } satisfies Template;
}

const names = (document: DashboardDocument) =>
  document.tabs.map(({ name }) => name);

const own: Tab = {
  id: "mine",
  name: "Mine",
  placements: [],
  templateId: null,
  edited: true,
};

describe("a first-time Dashboard", () => {
  it("is one Template Tab per Template, in order, the first shown", () => {
    const document = documentFromTemplates([
      template("finance", "3", "revenue", "costs"),
      template("operations"),
    ]);

    expect(document).toEqual({
      schemaVersion: SCHEMA_VERSION,
      activeTabId: "template:finance",
      tabs: [
        {
          id: "template:finance",
          name: "Name of finance",
          templateId: "finance",
          templateRevision: "3",
          edited: false,
          placements: [
            {
              id: "template:finance:0",
              widgetId: "revenue",
              size: { columns: 2, rows: 1 },
            },
            {
              id: "template:finance:1",
              widgetId: "costs",
              size: { columns: 2, rows: 1 },
            },
          ],
        },
        expect.objectContaining({
          id: "template:operations",
          templateId: "operations",
        }),
      ],
    });
    expect(readDocument(document)).toEqual(document);
  });

  it("is one empty, unedited Tab without Templates", () => {
    expect(documentFromTemplates([])).toEqual({
      schemaVersion: SCHEMA_VERSION,
      activeTabId: "overview",
      tabs: [
        {
          id: "overview",
          name: "Overview",
          placements: [],
          templateId: null,
          edited: false,
        },
      ],
    });
  });

  it("takes a Template listed twice once, as first listed", () => {
    const document = documentFromTemplates([
      template("finance", "1"),
      { ...template("finance", "2"), name: "Again" },
    ]);

    expect(names(document)).toEqual(["Name of finance"]);
  });

  it("does not share a size with the Template it came from", () => {
    const finance = template("finance");
    const document = documentFromTemplates([finance]);

    expect(document.tabs[0].placements[0].size).not.toBe(
      finance.placements[0].size
    );
  });
});

describe("bringing a saved Dashboard up to its Templates", () => {
  const saved = (...tabs: Tab[]): DashboardDocument => ({
    schemaVersion: SCHEMA_VERSION,
    activeTabId: tabs[0].id,
    tabs,
  });
  const built = (id: string, revision = "1") =>
    documentFromTemplates([template(id, revision)]).tabs[0];

  it("keeps an untouched Template Tab whose Template has not changed", () => {
    const document = saved(own, built("finance"));

    expect(mergeTemplates(document, [template("finance")])).toEqual(document);
  });

  it("goes by the revision alone: a Template changed under the same one is not rebuilt", () => {
    const document = saved(built("finance"));

    expect(
      mergeTemplates(document, [template("finance", "1", "costs")])
    ).toEqual(document);
  });

  it("rebuilds an untouched Template Tab in place when its Template changes", () => {
    const document = saved(built("finance"), own, built("operations"));
    const changed = template("finance", "2", "costs");

    const merged = mergeTemplates(document, [changed, template("operations")]);

    expect(merged.tabs).toEqual([
      { ...built("finance", "2"), placements: [expect.anything()] },
      own,
      built("operations"),
    ]);
    expect(merged.tabs[0].placements[0].widgetId).toBe("costs");
  });

  it("rebuilds a Template Tab saved without a revision", () => {
    const { templateRevision: _, ...unrevised } = {
      ...built("finance"),
      name: "Old",
    };
    const merged = mergeTemplates(saved(unrevised), [template("finance")]);

    expect(merged.tabs).toEqual([built("finance")]);
  });

  it("removes an untouched Template Tab whose Template is gone, and shows the next", () => {
    const document = saved(built("finance"), own);

    const merged = mergeTemplates(document, []);

    expect(merged.tabs).toEqual([own]);
    expect(merged.activeTabId).toBe("mine");
    expect(merged.settledTemplateIds).toBeUndefined();
  });

  it("keeps the Tab shown when it stays", () => {
    const document = { ...saved(built("finance"), own), activeTabId: "mine" };

    expect(mergeTemplates(document, []).activeTabId).toBe("mine");
  });

  it("leaves one empty Tab when every Tab goes with its Template", () => {
    const merged = mergeTemplates(saved(built("finance")), []);

    expect(merged).toEqual(documentFromTemplates([]));
  });

  it("keeps an edited Template Tab as it is, whatever its Template does", () => {
    const edited = renameTab(saved(built("finance")), "template:finance", "X");

    expect(mergeTemplates(edited, [template("finance", "2")])).toEqual(edited);
    expect(mergeTemplates(edited, [])).toEqual(edited);
  });

  it("appends a new Template as a Template Tab, after the User's own", () => {
    const merged = mergeTemplates(saved(own), [template("finance")]);

    expect(merged.tabs).toEqual([own, built("finance")]);
    expect(merged.activeTabId).toBe("mine");
  });

  it("never brings back a Template whose Tab the User deleted", () => {
    const both = saved(built("finance"), own);
    const deleted = removeTab(both, "template:finance");

    expect(deleted.settledTemplateIds).toEqual(["finance"]);
    expect(mergeTemplates(deleted, [template("finance", "2")])).toEqual(
      deleted
    );
  });

  it("settles a Template once, however often its Tab is deleted", () => {
    const document = {
      ...saved(built("finance"), own),
      settledTemplateIds: ["finance", "sales"],
    };

    expect(removeTab(document, "template:finance").settledTemplateIds).toEqual([
      "finance",
      "sales",
    ]);
  });

  it("settles nothing when the User deletes a Tab of their own", () => {
    const document = saved(built("finance"), own);

    expect(removeTab(document, "mine")).not.toHaveProperty(
      "settledTemplateIds"
    );
  });

  it("brings back a Template that returns after it went", () => {
    const gone = mergeTemplates(saved(own, built("finance")), []);

    expect(mergeTemplates(gone, [template("finance")]).tabs).toEqual([
      own,
      built("finance"),
    ]);
  });

  it("stops following once a Placement is added", () => {
    const document = addPlacements(
      saved(built("finance")),
      "template:finance",
      [{ id: "p", widgetId: "orders", size: { columns: 1, rows: 1 } }]
    );

    expect(mergeTemplates(document, [template("finance", "2")])).toEqual(
      document
    );
  });
});

const templates = fc.uniqueArray(
  fc.record({
    id: fc.constantFrom("a", "b", "c", "d"),
    revision: fc.constantFrom("1", "2"),
  }),
  { selector: ({ id }) => id, maxLength: 4 }
);

describe("merging Templates", () => {
  it("is idempotent, and keeps at least one Tab", () => {
    fc.assert(
      fc.property(templates, templates, fc.nat(4), (before, after, deleted) => {
        const start = documentFromTemplates(
          before.map(({ id, revision }) => template(id, revision))
        );
        const tab = start.tabs[deleted % start.tabs.length];
        const edited = removeTab(start, tab.id);
        const next = after.map(({ id, revision }) => template(id, revision));

        const once = mergeTemplates(edited, next);

        expect(once.tabs.length).toBeGreaterThan(0);
        expect(once.tabs.map(({ id }) => id)).toContain(once.activeTabId);
        expect(mergeTemplates(once, next)).toEqual(once);
      })
    );
  });
});
