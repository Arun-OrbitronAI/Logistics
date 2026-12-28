// Drag and drop (issue #40): in Edit mode a User drags a Placement within the
// Layout, and a Tab within the tab bar, by its handle. dnd-kit loads only in
// Edit mode. jsdom has no layout, so `layOutInARow` places the Movables for
// dnd-kit to measure, and the keyboard drags them; the pointer is dragged in
// the browser suite (e2e/drag.spec.ts).
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { DashboardDocument } from "@arun-orbitronai/analytics-dashboard";
import { layOutInARow, pause, press, restoreLayout } from "./drag";
import {
  button,
  click,
  placementTitles,
  queryButton,
  renderEditable,
  tabNames,
  twoTabs,
} from "./editing";
import { documentWith, renderDashboard, stubWidget } from "./stubs";

const widgets = ["revenue", "orders", "stock"].map(
  (id) => stubWidget(id).widget
);

/** What the polite live region says: the last move's announcement. */
const announced = () =>
  document.querySelector("[aria-live='polite']")?.textContent;

/** The lists whose Movables can be dragged now: dnd-kit has loaded for them. */
const ready = () =>
  [...document.querySelectorAll("[data-drag-ready]")].map(
    (element) => element.tagName
  );

/** Renders the document, enters Edit mode, and waits for dnd-kit to load. */
async function editing(document: DashboardDocument) {
  const rendered = await renderEditable(widgets, document);
  click("Customize");
  await waitFor(() => expect(ready()).toHaveLength(2));
  return rendered;
}

/** Picks up the Movable by its handle, moves it, and drops it, by keyboard. */
async function dragByKeyboard(
  handle: string,
  moves: ("ArrowRight" | "ArrowLeft")[]
) {
  button(handle).focus();
  await press("Space");
  for (const move of moves) {
    await press(move);
    await pause(300);
  }
  await press("Space");
  await pause(50);
}

/** The document saved once the autosave has saved the last edit. */
async function saved(
  storage: Awaited<ReturnType<typeof renderEditable>>["storage"],
  check: (document: DashboardDocument) => void
) {
  await waitFor(async () => check(await storage.stored()), { timeout: 2000 });
}

const placementIds = (document: DashboardDocument) =>
  document.tabs[0].placements.map(({ id }) => id);

beforeEach(layOutInARow);

afterEach(() => {
  cleanup();
  restoreLayout();
});

describe("dragging a Placement", () => {
  it("is offered by a handle on each Placement and Tab, only in Edit mode", async () => {
    await renderEditable(widgets, twoTabs());
    expect(queryButton("Drag Title of revenue")).toBeNull();
    expect(queryButton("Drag tab Overview")).toBeNull();

    click("Customize");

    const frame = screen.getByRole("article", { name: "Title of revenue" });
    expect(
      within(frame).getByRole("button", { name: "Drag Title of revenue" })
    ).toBeTruthy();
    expect(button("Drag tab Overview")).toBeTruthy();
    expect(button("Drag tab Orders")).toBeTruthy();
    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);

    await waitFor(() => expect(ready()).toEqual(["UL", "DIV"]));

    click("Done");

    expect(queryButton("Drag Title of revenue")).toBeNull();
    expect(queryButton("Drag tab Overview")).toBeNull();
    expect(ready()).toEqual([]);
  });

  it("moves it by keyboard, announces it, and saves the new order", async () => {
    const { storage } = await editing(
      documentWith("revenue", "orders", "stock")
    );

    await dragByKeyboard("Drag Title of revenue", ["ArrowRight", "ArrowRight"]);

    expect(placementTitles()).toEqual([
      "Title of orders",
      "Title of stock",
      "Title of revenue",
    ]);
    expect(announced()).toBe("Moved Title of revenue to position 3 of 3.");
    await saved(storage, (document) => {
      expect(placementIds(document)).toEqual([
        "placement-orders",
        "placement-stock",
        "placement-revenue",
      ]);
      expect(document.tabs[0].edited).toBe(true);
    });
  });

  it("moves it earlier, by one", async () => {
    const { storage } = await editing(
      documentWith("revenue", "orders", "stock")
    );

    await dragByKeyboard("Drag Title of stock", ["ArrowLeft"]);

    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of stock",
      "Title of orders",
    ]);
    expect(announced()).toBe("Moved Title of stock to position 2 of 3.");
    await saved(storage, (document) =>
      expect(placementIds(document)).toEqual([
        "placement-revenue",
        "placement-stock",
        "placement-orders",
      ])
    );
  });

  it("moves past a Placement whose Widget is not shown, which keeps its place", async () => {
    const document = documentWith("revenue", "gone", "orders", "stock");
    const { storage } = await editing(document);

    await dragByKeyboard("Drag Title of revenue", ["ArrowRight"]);

    expect(placementTitles()).toEqual([
      "Title of orders",
      "Title of revenue",
      "Title of stock",
    ]);
    expect(announced()).toBe("Moved Title of revenue to position 2 of 3.");
    await saved(storage, (stored) =>
      expect(placementIds(stored)).toEqual([
        "placement-gone",
        "placement-orders",
        "placement-revenue",
        "placement-stock",
      ])
    );
  });

  it("says when it is picked up, and puts it back on Escape, saving nothing", async () => {
    const { storage } = await editing(
      documentWith("revenue", "orders", "stock")
    );

    button("Drag Title of revenue").focus();
    await press("Space");
    expect(announced()).toBe(
      "Picked up Title of revenue. Move it with the arrow keys, drop it with Space, or put it back with Escape."
    );
    await press("ArrowRight");
    await pause(300);
    await press("Escape");
    await pause(50);

    expect(announced()).toBe("Put Title of revenue back where it was.");
    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of orders",
      "Title of stock",
    ]);
    await pause(1100);
    expect(storage.saves).toEqual([]);
  });

  it("changes nothing when dropped where it started", async () => {
    const { storage } = await editing(
      documentWith("revenue", "orders", "stock")
    );

    await dragByKeyboard("Drag Title of orders", []);

    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of orders",
      "Title of stock",
    ]);
    expect(announced()).toMatch(/^Picked up Title of orders\./);
    await pause(1100);
    expect(storage.saves).toEqual([]);
  });

  it("drags on the Tab shown next, its Placements found again", async () => {
    const document = twoTabs();
    document.tabs[1].placements = ["orders", "stock"].map((widgetId) => ({
      id: `placement-${widgetId}`,
      widgetId,
      size: { columns: 1, rows: 1 },
    }));
    document.tabs[0].placements.push({
      id: "placement-stock-on-overview",
      widgetId: "stock",
      size: { columns: 1, rows: 1 },
    });
    const { storage } = await editing(document);

    click("Orders");
    await pause(50);
    await dragByKeyboard("Drag Title of orders", ["ArrowRight"]);

    expect(placementTitles()).toEqual(["Title of stock", "Title of orders"]);
    await saved(storage, (stored) =>
      expect(stored.tabs[1].placements.map(({ id }) => id)).toEqual([
        "placement-stock",
        "placement-orders",
      ])
    );
  });

  it("says what a drag does only in the Dashboard's own live region", async () => {
    const { view } = await editing(documentWith("revenue", "orders"));

    button("Drag Title of revenue").focus();
    await press("Space");

    // One polite region and one status, the save status: both the Dashboard's.
    const regions = [
      ...document.querySelectorAll("[aria-live]"),
      ...screen.queryAllByRole("status"),
    ];
    expect(regions).toHaveLength(2);
    for (const region of regions) {
      expect(view.container.contains(region)).toBe(true);
    }
    await press("Escape");
  });

  it("has no accessibility violations in Edit mode", async () => {
    const { view } = await editing(twoTabs());

    expect((await axe(view.container)).violations).toEqual([]);
  });

  it("has no accessibility violations with a Placement picked up and moved", async () => {
    const { view } = await editing(documentWith("revenue", "orders", "stock"));
    button("Drag Title of revenue").focus();
    await press("Space");
    await press("ArrowRight");
    await pause(300);

    expect(announced()).toMatch(/Title of revenue/);
    expect((await axe(view.container)).violations).toEqual([]);
    await press("Escape");
  });
});

describe("dragging a Tab", () => {
  it("moves it on the tab bar, announces it, and saves the order, leaving the Tabs unedited", async () => {
    const { storage } = await editing(twoTabs());

    await dragByKeyboard("Drag tab Overview", ["ArrowRight"]);

    expect(tabNames()).toEqual(["Orders", "Overview", "Add tab"]);
    expect(announced()).toBe("Moved the Tab Overview to position 2 of 2.");
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Overview"
    );
    await saved(storage, (document) => {
      expect(document.tabs.map(({ id }) => id)).toEqual(["orders", "overview"]);
      expect(document.tabs.map(({ edited }) => edited)).toEqual([false, false]);
    });
  });

  it("changes nothing when dropped where it started", async () => {
    const { storage } = await editing(twoTabs());

    await dragByKeyboard("Drag tab Orders", []);

    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
    await pause(1100);
    expect(storage.saves).toEqual([]);
  });

  it("puts it back on Escape", async () => {
    await editing(twoTabs());

    button("Drag tab Orders").focus();
    await press("Space");
    expect(announced()).toMatch(/^Picked up the Tab Orders\./);
    await press("ArrowLeft");
    await pause(300);
    await press("Escape");
    await pause(50);

    expect(announced()).toBe("Put the Tab Orders back where it was.");
    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
  });
});

describe("Edit mode and its Placements", () => {
  it("does not mount a Placement again, so its Widget does not fetch again", async () => {
    restoreLayout();
    const stub = stubWidget("revenue");
    await renderDashboard([stub.widget], documentWith("revenue"));
    expect(stub.fetches).toHaveLength(1);

    click("Customize");
    await pause(50);
    click("Done");
    await pause(50);

    expect(stub.fetches).toHaveLength(1);
  });
});
