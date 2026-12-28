// Reading a stored document is internal to the package (ADR 0008: the
// framework owns migration), so tested from its own file.
import { describe, expect, it } from "vitest";
import { readDocument, readNewerDocument } from "../src/read-document";
import { documentWith } from "./stubs";

const valid = () => documentWith("revenue");
const tab = () => valid().tabs[0];
const placement = () => tab().placements[0];

function withTab(change: Record<string, unknown>) {
  return { ...valid(), tabs: [{ ...tab(), ...change }] };
}

function withPlacement(change: Record<string, unknown>) {
  return withTab({ placements: [{ ...placement(), ...change }] });
}

describe("reading a stored Dashboard document", () => {
  it("reads a current document as it is", () => {
    const document = valid();
    document.tabs[0].templateId = "finance";
    document.tabs[0].edited = true;
    document.tabs[0].placements[0].size = { columns: 4, rows: 2 };

    expect(readDocument(document)).toEqual(document);
  });

  it("refuses what is not an object", () => {
    for (const value of [null, undefined, "text", 1, [valid()]]) {
      expect(readDocument(value)).toBeNull();
    }
  });

  it("refuses a schema version it does not know, newer or older", () => {
    expect(readDocument({ ...valid(), schemaVersion: 2 })).toBeNull();
    expect(readDocument({ ...valid(), schemaVersion: 0 })).toBeNull();
    expect(readDocument({ ...valid(), schemaVersion: undefined })).toBeNull();
  });

  it.each<[string, unknown]>([
    ["no active Tab", { ...valid(), activeTabId: 1 }],
    ["no Tabs", { ...valid(), tabs: [] }],
    ["Tabs not a list", { ...valid(), tabs: { 0: tab() } }],
    ["a Tab that is not an object", { ...valid(), tabs: [null] }],
    ["a Tab without an ID", withTab({ id: undefined })],
    ["a Tab without a name", withTab({ name: 3 })],
    ["a Tab without Placements", withTab({ placements: null })],
    ["a Template link that is not text", withTab({ templateId: 7 })],
    ["an edited flag that is not true or false", withTab({ edited: "yes" })],
    ["a Template revision that is not text", withTab({ templateRevision: 2 })],
    [
      "settled Templates that are not a list",
      { ...valid(), settledTemplateIds: "finance" },
    ],
    [
      "a settled Template that is not text",
      { ...valid(), settledTemplateIds: ["finance", 3] },
    ],
    ["a Placement without an ID", withPlacement({ id: null })],
    ["a Placement without a Widget", withPlacement({ widgetId: 4 })],
    ["a Placement without a size", withPlacement({ size: undefined })],
    [
      "a Placement five columns wide",
      withPlacement({ size: { columns: 5, rows: 1 } }),
    ],
    [
      "a Placement three rows high",
      withPlacement({ size: { columns: 1, rows: 3 } }),
    ],
  ])("refuses a document with %s", (_, value) => {
    expect(readDocument(value)).toBeNull();
  });

  it("reads a Template revision and the settled Templates", () => {
    const document = { ...valid(), settledTemplateIds: ["sales"] };
    document.tabs[0] = {
      ...tab(),
      templateId: "finance",
      templateRevision: "3",
    };

    expect(readDocument(document)).toEqual(document);
  });

  it("reads Tabs with and without a Template link", () => {
    const document = valid();
    const linked = { ...tab(), id: "linked", templateId: "finance" };
    document.tabs.push(linked);

    expect(readDocument(document)?.tabs).toEqual([tab(), linked]);
  });
});

describe("reading a document a newer release saved", () => {
  it("reads one whose Tabs and Placements this release can show", () => {
    const document = { ...valid(), schemaVersion: 2, filters: {} };

    expect(readNewerDocument(document)).toEqual(document);
    expect(readNewerDocument({ ...valid(), schemaVersion: 30 })).toBeTruthy();
  });

  it("refuses a current, older or unversioned document", () => {
    for (const schemaVersion of [1, 0, 1.5, "2", undefined]) {
      expect(readNewerDocument({ ...valid(), schemaVersion })).toBeNull();
    }
  });

  it("refuses one whose Tabs it cannot show", () => {
    expect(readNewerDocument(null)).toBeNull();
    const newer = (change: Record<string, unknown>) => ({
      ...valid(),
      schemaVersion: 2,
      ...change,
    });
    expect(readNewerDocument(newer({ tabs: [] }))).toBeNull();
    expect(readNewerDocument(newer({ activeTabId: 1 }))).toBeNull();
    expect(
      readNewerDocument(newer({ tabs: [{ ...tab(), placements: null }] }))
    ).toBeNull();
  });
});
