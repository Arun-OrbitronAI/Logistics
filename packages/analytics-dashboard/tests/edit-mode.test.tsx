// Edit mode and Tabs (issue #39): *Customize* / *Done*, a tab bar editable
// only in Edit mode, removing a Placement, and adding and renaming Tabs.
// Each edit autosaves. Deleting a Tab is in delete-tab.test.tsx.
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
    // The control that had focus went with the Placement.
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 2, name: "Overview" })
    );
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
    expect(tabName()).toHaveProperty("value", "Sales");
    const stored = await savedDocument(storage);
    expect(stored.tabs[0]).toMatchObject({ name: "Sales", edited: true });
  });

  it("refuses a name of spaces alone, and keeps the name", async () => {
    const { storage } = await renderEditable(widgets, twoTabs());
    click("Customize");
    expect(tabName()).toHaveProperty("validity.valid", true);

    fireEvent.change(tabName(), { target: { value: "   " } });

    // The browser does not submit the form, and says why.
    expect(tabName()).toHaveProperty("validity.patternMismatch", true);
    expect(tabName().getAttribute("title")).toBe(
      "A Tab name cannot be only spaces."
    );
    // Were it submitted anyway, nothing changes.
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
});
