import { describe, expect, it } from "vitest";
import { STATE_WIDGET_SIZE, statesDocument } from "../index";

describe("statesDocument", () => {
  it("is one shown, unedited Tab with a one-cell Placement of each state Widget", () => {
    const one = { columns: 1, rows: 1 };
    expect(STATE_WIDGET_SIZE).toEqual(one);
    expect(statesDocument()).toEqual({
      schemaVersion: 1,
      activeTabId: "states",
      tabs: [
        {
          id: "states",
          name: "Widget states",
          templateId: null,
          edited: false,
          placements: [
            "state-loading",
            "state-empty",
            "state-error",
            "state-stale",
            "state-ready",
          ].map((id) => ({ id, widgetId: id, size: one })),
        },
      ],
    });
  });

  it("is a new document each time, its sizes not shared", () => {
    const document = statesDocument();
    expect(document).not.toBe(statesDocument());
    const [first, second] = document.tabs[0].placements;
    expect(first.size).not.toBe(second.size);
    expect(first.size).not.toBe(STATE_WIDGET_SIZE);
  });
});
