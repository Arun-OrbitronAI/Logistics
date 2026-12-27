// Edit mode and Tabs (issue #39): *Customize* / *Done*, a tab bar editable
// only in Edit mode, removing a Placement, and adding, renaming and deleting
// Tabs with at least one always left. Each edit autosaves.
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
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

const revenue = stubWidget("revenue");
const orders = stubWidget("orders");
const widgets = [revenue.widget, orders.widget];
const tabName = () => screen.getByRole("textbox", { name: "Tab name" });

function rename(name: string) {
  fireEvent.change(tabName(), { target: { value: name } });
  const form = screen.getByRole("form", { name: "Tab settings" });
  // `false`: the form handled the submit, and the page stays.
  expect(fireEvent.submit(form)).toBe(false);
}

describe("Edit mode", () => {
  it("is entered with Customize and left with Done", async () => {
    await renderEditable(widgets, twoTabs());
    expect(queryButton("Done")).toBeNull();
    expect(queryButton("Add widgets")).toBeNull();
    expect(queryButton("Remove Title of revenue")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();

    click("Customize");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(queryButton("Customize")).toBeNull();
    expect(button("Add widgets")).toBeTruthy();
    expect(button("Remove Title of revenue")).toBeTruthy();

    click("Done");
    expect(button("Customize")).toBeTruthy();
    expect(queryButton("Add widgets")).toBeNull();
    expect(queryButton("Remove Title of revenue")).toBeNull();
  });

  it("offers Tab changes only in Edit mode", async () => {
    await renderEditable(widgets, twoTabs());
    expect(tabNames()).toEqual(["Overview", "Orders"]);
    expect(screen.queryByRole("form", { name: "Tab settings" })).toBeNull();

    click("Customize");
    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
    expect(screen.getByRole("form", { name: "Tab settings" })).toBeTruthy();

    click("Done");
    expect(tabNames()).toEqual(["Overview", "Orders"]);
    expect(screen.queryByRole("form", { name: "Tab settings" })).toBeNull();
  });

  it("removes a Placement, and saves the Dashboard without it", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());
    click("Customize");

    click("Remove Title of revenue");

    expect(placementTitles()).toEqual([]);
    expect(screen.getByText("No widgets yet.")).toBeTruthy();
    const stored = await savedDocument(storage);
    expect(stored.tabs[0]).toMatchObject({ placements: [], edited: true });
    expect(stored.tabs[1]).toEqual(twoTabs().tabs[1]);
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const { view } = await renderEditable(widgets, twoTabs());
    click("Customize");

    expect((await axe(view.container)).violations).toEqual([]);
  });
});

describe("the tab bar", () => {
  it("marks the shown Tab, and shows another when it is chosen", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());
    expect(button("Overview").getAttribute("aria-current")).toBe("page");
    expect(button("Orders").getAttribute("aria-current")).toBeNull();

    click("Orders");

    expect(screen.getByRole("heading", { name: "Orders" })).toBeTruthy();
    expect(placementTitles()).toEqual(["Title of orders"]);
    expect(button("Orders").getAttribute("aria-current")).toBe("page");
    expect(button("Overview").getAttribute("aria-current")).toBeNull();
    expect((await savedDocument(storage)).activeTabId).toBe("orders");
  });

  it("saves nothing when the shown Tab is chosen again", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());

    click("Overview");
    await savedDocument(storage);

    expect(storage.saves).toEqual([]);
  });

  it("marks the Tab the Product shows", async () => {
    await renderEditable(widgets, twoTabs(), "orders");

    expect(button("Orders").getAttribute("aria-current")).toBe("page");
    expect(button("Overview").getAttribute("aria-current")).toBeNull();
  });
});

describe("managing Tabs", () => {
  it("adds an empty Tab, shows it, and saves it", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());
    click("Customize");

    click("Add tab");

    expect(tabNames()).toEqual(["Overview", "Orders", "Tab 3", "Add tab"]);
    expect(screen.getByRole("heading", { name: "Tab 3" })).toBeTruthy();
    expect(screen.getByText("No widgets yet.")).toBeTruthy();
    expect(tabName()).toHaveProperty("value", "Tab 3");
    const stored = await savedDocument(storage);
    expect(stored.tabs.map(({ name }) => name)).toEqual([
      "Overview",
      "Orders",
      "Tab 3",
    ]);
    expect(stored.activeTabId).toBe(stored.tabs[2].id);
    expect(stored.tabs[2].placements).toEqual([]);
  });

  it("renames the shown Tab, trimmed, and saves it as edited", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());
    click("Customize");
    expect(tabName()).toHaveProperty("value", "Overview");

    rename("  Sales  ");

    expect(tabNames()).toEqual(["Sales", "Orders", "Add tab"]);
    expect(screen.getByRole("heading", { name: "Sales" })).toBeTruthy();
    const stored = await savedDocument(storage);
    expect(stored.tabs[0]).toMatchObject({ name: "Sales", edited: true });
  });

  it("keeps the name when the new one is blank", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());
    click("Customize");

    rename("   ");
    await savedDocument(storage);

    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
    expect(storage.saves).toEqual([]);
  });

  it("shows the name of each Tab as it is shown", async () => {
    await renderEditable(widgets, twoTabs());
    click("Customize");
    fireEvent.change(tabName(), { target: { value: "Typed" } });

    click("Orders");

    expect(tabName()).toHaveProperty("value", "Orders");
  });

  it("deletes the shown Tab, shows the next, and saves", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());
    click("Customize");

    click("Delete tab");

    expect(tabNames()).toEqual(["Orders", "Add tab"]);
    expect(placementTitles()).toEqual(["Title of orders"]);
    const stored = await savedDocument(storage);
    expect(stored.tabs.map(({ id }) => id)).toEqual(["orders"]);
    expect(stored.activeTabId).toBe("orders");
  });

  it("keeps the last Tab: Delete tab is disabled, and says why", async () => {
    await renderEditable(widgets, twoTabs());
    click("Customize");
    expect(button("Delete tab")).toHaveProperty("disabled", false);
    expect(
      screen.queryByText("A Dashboard keeps at least one Tab.")
    ).toBeNull();

    click("Delete tab");

    const remove = button("Delete tab");
    expect(remove).toHaveProperty("disabled", true);
    const hint = screen.getByText("A Dashboard keeps at least one Tab.");
    expect(remove.getAttribute("aria-describedby")).toBe(hint.id);
    fireEvent.click(remove);
    expect(tabNames()).toEqual(["Orders", "Add tab"]);
  });
});
