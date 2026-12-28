// Move menus and *Copy to tab* (issue #29): a User rearranges Placements and
// Tabs without dragging, and copies a Placement to another Tab. Focus returns
// to the moved Movable, and a live region announces each move.
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { DashboardDocument } from "@arun-orbitronai/analytics-dashboard";
import {
  button,
  click,
  placementTitles,
  queryButton,
  renderEditable,
  savedDocument,
  tabNames,
  twoTabs,
} from "./editing";
import { stubWidget } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const widgets = ["revenue", "orders", "stock"].map(
  (id) => stubWidget(id).widget
);

const placement = (widgetId: string) => ({
  id: `placement-${widgetId}`,
  widgetId,
  size: { columns: 1 as const, rows: 1 as const },
});

/** "Overview" (shown) holds revenue, orders and stock; "Orders" holds orders. */
function threeOnOverview(): DashboardDocument {
  const document = twoTabs();
  return {
    ...document,
    tabs: [
      {
        ...document.tabs[0],
        placements: ["revenue", "orders", "stock"].map(placement),
      },
      document.tabs[1],
    ],
  };
}

/** What the polite live region says: the last move's announcement. */
const announced = () =>
  document.querySelector("[aria-live='polite']")?.textContent;
const ids = (document: DashboardDocument) =>
  document.tabs.map((tab) => tab.placements.map(({ id }) => id));

/** Opens a menu by its button's name and chooses a choice in it. */
function choose(menu: string, choice: string) {
  click(menu);
  const list = screen.getByRole("list", { name: menu });
  fireEvent.click(within(list).getByRole("button", { name: choice }));
}

async function editing(document = threeOnOverview()) {
  const rendered = await renderEditable(widgets, document);
  click("Customize");
  return rendered;
}

describe("a Placement's Move menu", () => {
  it("is offered only in Edit mode", async () => {
    await renderEditable(widgets, threeOnOverview());
    expect(queryButton("Move Title of revenue")).toBeNull();
    expect(queryButton("Move tab Overview")).toBeNull();
    expect(announced()).toBe("");

    click("Customize");

    expect(button("Move Title of revenue")).toBeTruthy();
    expect(button("Move tab Overview")).toBeTruthy();
  });

  it("moves a Placement later, keeps focus on it, announces it, and saves", async () => {
    const { storage } = await editing();

    choose("Move Title of revenue", "Move later");

    expect(placementTitles()).toEqual([
      "Title of orders",
      "Title of revenue",
      "Title of stock",
    ]);
    expect(document.activeElement).toBe(button("Move Title of revenue"));
    expect(announced()).toBe("Moved Title of revenue to position 2 of 3.");
    expect(screen.queryByRole("list", { name: "Move Title of revenue" })).toBe(
      null
    );
    const stored = await savedDocument(storage);
    expect(ids(stored)).toEqual([
      ["placement-orders", "placement-revenue", "placement-stock"],
      ["placement-orders"],
    ]);
    expect(stored.tabs[0].edited).toBe(true);
  });

  it("moves a Placement earlier, first and last", async () => {
    await editing();

    choose("Move Title of stock", "Move earlier");
    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of stock",
      "Title of orders",
    ]);
    expect(announced()).toBe("Moved Title of stock to position 2 of 3.");

    choose("Move Title of orders", "Move first");
    expect(placementTitles()).toEqual([
      "Title of orders",
      "Title of revenue",
      "Title of stock",
    ]);
    expect(announced()).toBe("Moved Title of orders to position 1 of 3.");
    expect(document.activeElement).toBe(button("Move Title of orders"));

    choose("Move Title of orders", "Move last");
    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of stock",
      "Title of orders",
    ]);
    expect(announced()).toBe("Moved Title of orders to position 3 of 3.");
    expect(document.activeElement).toBe(button("Move Title of orders"));
  });

  it("disables the moves that go nowhere", async () => {
    await editing();

    click("Move Title of revenue");
    const first = screen.getByRole("list", { name: "Move Title of revenue" });
    const disabled = (name: string) =>
      within(first).getByRole("button", { name }) as HTMLButtonElement;
    expect(disabled("Move earlier").disabled).toBe(true);
    expect(disabled("Move first").disabled).toBe(true);
    expect(disabled("Move later").disabled).toBe(false);
    expect(disabled("Move last").disabled).toBe(false);

    click("Move Title of stock");
    const last = screen.getByRole("list", { name: "Move Title of stock" });
    const state = (name: string) =>
      (within(last).getByRole("button", { name }) as HTMLButtonElement)
        .disabled;
    expect([
      state("Move earlier"),
      state("Move first"),
      state("Move later"),
      state("Move last"),
    ]).toEqual([false, false, true, true]);
  });

  it("moves a Placement to another Tab and follows it there", async () => {
    const { storage } = await editing();

    choose("Move Title of revenue", "Move to Orders");

    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Orders"
    );
    expect(placementTitles()).toEqual(["Title of orders", "Title of revenue"]);
    expect(document.activeElement).toBe(button("Move Title of revenue"));
    expect(announced()).toBe("Moved Title of revenue to the Tab Orders.");
    const stored = await savedDocument(storage);
    expect(ids(stored)).toEqual([
      ["placement-orders", "placement-stock"],
      ["placement-orders", "placement-revenue"],
    ]);
    expect(stored.activeTabId).toBe("orders");
  });

  it("gives focus to the shown Tab's heading when the Product keeps the Tab shown", async () => {
    const { storage } = await renderEditable(
      widgets,
      threeOnOverview(),
      "overview"
    );
    click("Customize");

    choose("Move Title of revenue", "Move to Orders");

    expect(placementTitles()).toEqual(["Title of orders", "Title of stock"]);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 2, name: "Overview" })
    );
    expect(announced()).toBe("Moved Title of revenue to the Tab Orders.");
    expect(ids(await savedDocument(storage))[1]).toEqual([
      "placement-orders",
      "placement-revenue",
    ]);
  });

  it("closes on Escape and gives focus back to its button", async () => {
    const { storage } = await editing();
    click("Move Title of orders");
    expect(button("Move Title of orders").getAttribute("aria-expanded")).toBe(
      "true"
    );

    fireEvent.keyDown(button("Move later"), { key: "ArrowDown" });
    fireEvent.keyDown(button("Move Title of orders"), { key: "Enter" });
    expect(button("Move later")).toBeTruthy();

    fireEvent.keyDown(button("Move later"), { key: "Escape" });
    await savedDocument(storage);

    expect(screen.queryByRole("list", { name: "Move Title of orders" })).toBe(
      null
    );
    expect(button("Move Title of orders").getAttribute("aria-expanded")).toBe(
      "false"
    );
    expect(document.activeElement).toBe(button("Move Title of orders"));
    expect(storage.saves).toEqual([]);

    click("Move Title of orders");
    fireEvent.keyDown(button("Move Title of orders"), { key: "Escape" });
    expect(screen.queryByRole("list", { name: "Move Title of orders" })).toBe(
      null
    );
  });

  it("moves past a Placement whose Widget is not shown, which keeps its place", async () => {
    const document = threeOnOverview();
    document.tabs[0].placements.splice(1, 0, placement("gone"));
    const { storage } = await editing(document);

    choose("Move Title of revenue", "Move later");

    expect(placementTitles()).toEqual([
      "Title of orders",
      "Title of revenue",
      "Title of stock",
    ]);
    expect(announced()).toBe("Moved Title of revenue to position 2 of 3.");
    expect(ids(await savedDocument(storage))[0]).toEqual([
      "placement-gone",
      "placement-orders",
      "placement-revenue",
      "placement-stock",
    ]);
  });

  it("has no accessibility violations while open", async () => {
    vi.useRealTimers();
    const { view } = await editing();

    click("Move Title of revenue");
    click("Copy to tab: Title of orders");

    expect((await axe(view.container)).violations).toEqual([]);
  });
});

describe("Copy to tab", () => {
  it("copies a Placement to another Tab, keeps focus, announces it, and saves", async () => {
    const { storage } = await editing();

    choose("Copy to tab: Title of stock", "Copy to Orders");

    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of orders",
      "Title of stock",
    ]);
    expect(document.activeElement).toBe(button("Copy to tab: Title of stock"));
    expect(announced()).toBe("Copied Title of stock to the Tab Orders.");
    const stored = await savedDocument(storage);
    const copied = stored.tabs[1].placements;
    expect(copied.map(({ widgetId }) => widgetId)).toEqual(["orders", "stock"]);
    expect(copied[1].id).not.toBe("placement-stock");
    expect(copied[1].size).toEqual({ columns: 1, rows: 1 });
    expect(stored.tabs[0].placements).toHaveLength(3);
    expect(stored.activeTabId).toBe("overview");

    fireEvent.click(screen.getByRole("button", { name: "Orders" }));
    expect(placementTitles()).toEqual(["Title of orders", "Title of stock"]);
  });

  it("announces a second copy that says the same words again", async () => {
    await editing();
    const region = document.querySelector("[aria-live='polite']") as Element;

    choose("Copy to tab: Title of stock", "Copy to Orders");
    const first = region.firstElementChild;
    choose("Copy to tab: Title of stock", "Copy to Orders");

    expect(announced()).toBe("Copied Title of stock to the Tab Orders.");
    expect(region.firstElementChild).not.toBe(first);
    expect(region.firstElementChild?.isConnected).toBe(true);
  });

  it("is not offered when the Dashboard has one Tab", async () => {
    const document = threeOnOverview();
    await editing({ ...document, tabs: [document.tabs[0]] });

    expect(button("Move Title of revenue")).toBeTruthy();
    expect(queryButton("Copy to tab: Title of revenue")).toBeNull();
  });
});

describe("a Tab's Move menu", () => {
  it("moves the shown Tab, gives focus to it on the tab bar, announces it, and saves", async () => {
    const { storage } = await editing();

    choose("Move tab Overview", "Move later");

    expect(tabNames()).toEqual(["Orders", "Overview", "Add tab"]);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Overview" })
    );
    expect(announced()).toBe("Moved the Tab Overview to position 2 of 2.");
    const stored = await savedDocument(storage);
    expect(stored.tabs.map(({ id }) => id)).toEqual(["orders", "overview"]);
    expect(stored.tabs.map(({ edited }) => edited)).toEqual([false, false]);

    choose("Move tab Overview", "Move first");
    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
    expect(announced()).toBe("Moved the Tab Overview to position 1 of 2.");
  });

  it("moves earlier and last among three, disabling the moves that go nowhere", async () => {
    await editing();
    click("Add tab");

    click("Move tab Tab 3");
    const list = screen.getByRole("list", { name: "Move tab Tab 3" });
    const isDisabled = (name: string) =>
      (within(list).getByRole("button", { name }) as HTMLButtonElement)
        .disabled;
    expect(isDisabled("Move later")).toBe(true);
    expect(isDisabled("Move last")).toBe(true);
    fireEvent.click(within(list).getByRole("button", { name: "Move earlier" }));

    expect(tabNames()).toEqual(["Overview", "Tab 3", "Orders", "Add tab"]);
    expect(announced()).toBe("Moved the Tab Tab 3 to position 2 of 3.");

    choose("Move tab Tab 3", "Move last");
    expect(tabNames()).toEqual(["Overview", "Orders", "Tab 3", "Add tab"]);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Tab 3" })
    );
  });

  it("offers no move for the only Tab", async () => {
    const document = threeOnOverview();
    await editing({ ...document, tabs: [document.tabs[0]] });

    click("Move tab Overview");
    const list = screen.getByRole("list", { name: "Move tab Overview" });
    const choices = within(list).getAllByRole("button") as HTMLButtonElement[];
    expect(choices.map(({ disabled }) => disabled)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});
