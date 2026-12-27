// The Catalog (issue #39): pick several Widgets at once and add them to the
// Tab chosen in *Add to*; the same Widget may go on several Tabs.
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  button,
  click,
  placementTitles,
  renderEditable,
  savedDocument,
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

const revenue = stubWidget("revenue");
const orders = stubWidget("orders", {
  meta: { title: "Orders", description: "Orders placed today" },
  defaultSize: { columns: 2, rows: 2 },
});
const widgets = [revenue.widget, orders.widget];

const catalog = () => screen.getByRole("dialog", { name: "Add widgets" });
const queryCatalog = () => screen.queryByRole("dialog");
const checkbox = (name: string) =>
  within(catalog()).getByRole("checkbox", { name });
const addTo = () => within(catalog()).getByRole("combobox", { name: "Add to" });
const pick = (name: string) => fireEvent.click(checkbox(name));

async function openCatalog(activeTabId?: string) {
  const rendered = await renderEditable(widgets, twoTabs(), activeTabId);
  click("Customize");
  click("Add widgets");
  return rendered;
}

describe("the Catalog", () => {
  it("lists every Widget with its description, none picked", async () => {
    await openCatalog();

    const boxes = within(catalog()).getAllByRole("checkbox");
    expect(boxes).toEqual([
      within(catalog()).getByRole("checkbox", {
        name: "Title of revenue",
        description: "About revenue",
      }),
      within(catalog()).getByRole("checkbox", {
        name: "Orders",
        description: "Orders placed today",
      }),
    ]);
    expect(boxes.map((box) => (box as HTMLInputElement).checked)).toEqual([
      false,
      false,
    ]);
    expect(document.activeElement).toBe(boxes[0]);
    expect(within(catalog()).queryByText("No widgets to add.")).toBeNull();
  });

  it("adds nothing until a Widget is picked", async () => {
    await openCatalog();
    const add = within(catalog()).getByRole("button", { name: "Add" });
    expect(add).toHaveProperty("disabled", true);

    pick("Orders");
    expect(add).toHaveProperty("disabled", false);
    pick("Orders");
    expect(add).toHaveProperty("disabled", true);
  });

  it("adds every picked Widget to the shown Tab, at its default size", async () => {
    const { storage } = await openCatalog();
    expect(addTo()).toHaveProperty("value", "overview");

    pick("Orders");
    pick("Title of revenue");
    // `false`: the Catalog handled the submit, and the page stays.
    expect(fireEvent.submit(button("Add"))).toBe(false);

    expect(queryCatalog()).toBeNull();
    expect(document.activeElement).toBe(button("Add widgets"));
    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of revenue",
      "Orders",
    ]);
    const [overview, ordersTab] = (await savedDocument(storage)).tabs;
    expect(overview.edited).toBe(true);
    expect(overview.placements.slice(1)).toEqual([
      {
        id: expect.any(String),
        widgetId: "revenue",
        size: { columns: 1, rows: 1 },
      },
      {
        id: expect.any(String),
        widgetId: "orders",
        size: { columns: 2, rows: 2 },
      },
    ]);
    const ids = overview.placements.map(({ id }) => id);
    expect(new Set(ids).size).toBe(3);
    expect(ordersTab).toEqual(twoTabs().tabs[1]);
  });

  it("adds to the Tab chosen in Add to, which can already hold the Widget", async () => {
    const { storage } = await openCatalog();
    expect(
      within(addTo())
        .getAllByRole("option")
        .map((option) => option.textContent)
    ).toEqual(["Overview", "Orders"]);

    pick("Orders");
    fireEvent.change(addTo(), { target: { value: "orders" } });
    click("Add");

    expect(placementTitles()).toEqual(["Title of revenue"]);
    const [overview, ordersTab] = (await savedDocument(storage)).tabs;
    expect(overview).toEqual(twoTabs().tabs[0]);
    expect(ordersTab.placements.map(({ widgetId }) => widgetId)).toEqual([
      "orders",
      "orders",
    ]);
  });

  it("starts Add to on the Tab the Product shows", async () => {
    await openCatalog("orders");

    expect(addTo()).toHaveProperty("value", "orders");
  });

  it("closes without adding on Cancel, and on Escape", async () => {
    const { storage } = await openCatalog();
    pick("Orders");

    click("Cancel");
    expect(queryCatalog()).toBeNull();
    expect(document.activeElement).toBe(button("Add widgets"));

    click("Add widgets");
    expect(checkbox("Orders")).toHaveProperty("checked", false);
    fireEvent.keyDown(checkbox("Orders"), { key: "Enter" });
    expect(queryCatalog()).not.toBeNull();
    fireEvent.keyDown(checkbox("Orders"), { key: "Escape" });
    expect(queryCatalog()).toBeNull();

    await savedDocument(storage);
    expect(storage.saves).toEqual([]);
    expect(placementTitles()).toEqual(["Title of revenue"]);
  });

  it("says so when there are no Widgets to add", async () => {
    await renderEditable([], twoTabs());
    click("Customize");
    click("Add widgets");

    expect(within(catalog()).getByText("No widgets to add.")).toBeTruthy();
    expect(within(catalog()).queryByRole("checkbox")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const { view } = await openCatalog();
    pick("Orders");

    expect((await axe(view.container)).violations).toEqual([]);
  });
});
