// Reading a stored document is internal to the package (ADR 0008: the
// framework owns migration), so tested from its own file.
import { describe, expect, it } from "vitest";
import { readDocument } from "../src/read-document";
import { documentWith } from "./stubs";

/** The message reading `value` failed with; empty if it was read. */
function unreadable(value: unknown): string {
  let thrown: unknown = null;
  try {
    readDocument(value);
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(Error);
  expect((thrown as Error).name).toBe("UnreadableDocumentError");
  return (thrown as Error).message;
}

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
    for (const value of [null, "text", 1, []]) {
      expect(unreadable(value)).toBe(
        "The stored Dashboard document cannot be read: not an object."
      );
    }
  });

  it("refuses a schema version it does not know, newer or older", () => {
    expect(unreadable({ ...valid(), schemaVersion: 2 })).toBe(
      "The stored Dashboard document cannot be read: unknown schema version 2."
    );
    expect(unreadable({ ...valid(), schemaVersion: 0 })).toMatch(/version 0/);
    expect(unreadable({ tabs: [] })).toMatch(/version undefined/);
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
    expect(unreadable(value)).toBe(
      "The stored Dashboard document cannot be read: malformed."
    );
  });

  it("reads Tabs with and without a Template link", () => {
    const document = valid();
    const linked = { ...tab(), id: "linked", templateId: "finance" };
    document.tabs.push(linked);

    expect(readDocument(document).tabs).toEqual([tab(), linked]);
  });
});
