// Deleting a Tab (issue #39): *Delete tab* asks first, because the Tab's
// Placements go with it and the autosave makes that final. At least one Tab
// is always left.
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  button,
  click,
  placementTitles,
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

const widgets = [stubWidget("revenue").widget, stubWidget("orders").widget];
const confirmation = () => screen.queryByRole("alertdialog");

async function askToDelete() {
  const rendered = await renderEditable(widgets, twoTabs());
  click("Customize");
  click("Delete tab");
  return rendered;
}

describe("Delete tab", () => {
  it("asks first, naming the Tab, with focus on Cancel", async () => {
    await renderEditable(widgets, twoTabs());
    click("Customize");
    expect(confirmation()).toBeNull();

    click("Delete tab");

    const dialog = screen.getByRole("alertdialog", {
      name: "Delete the Tab “Overview”?",
    });
    expect(dialog.getAttribute("aria-describedby")).toBe(
      within(dialog).getByText(
        "The Tab and every Widget on it are removed. This cannot be undone."
      ).id
    );
    expect(document.activeElement).toBe(button("Cancel"));
    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
  });

  it("deletes the shown Tab once confirmed, shows the next with focus on its name, and saves", async () => {
    const { storage } = await askToDelete();

    click("Delete");

    expect(confirmation()).toBeNull();
    expect(tabNames()).toEqual(["Orders", "Add tab"]);
    expect(placementTitles()).toEqual(["Title of orders"]);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 2, name: "Orders" })
    );
    const stored = await savedDocument(storage);
    expect(stored.tabs.map(({ id }) => id)).toEqual(["orders"]);
    expect(stored.activeTabId).toBe("orders");
  });

  it("keeps the Tab on Cancel, saves nothing, and gives focus back", async () => {
    const { storage } = await askToDelete();

    click("Cancel");
    await savedDocument(storage);

    expect(confirmation()).toBeNull();
    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
    expect(storage.saves).toEqual([]);
    expect(document.activeElement).toBe(button("Delete tab"));
  });

  it("keeps the Tab on Escape, and gives focus back", async () => {
    const { storage } = await askToDelete();

    fireEvent.keyDown(button("Cancel"), { key: "Escape" });
    await savedDocument(storage);

    expect(confirmation()).toBeNull();
    expect(tabNames()).toEqual(["Overview", "Orders", "Add tab"]);
    expect(storage.saves).toEqual([]);
    expect(document.activeElement).toBe(button("Delete tab"));
  });

  it("keeps the last Tab: Delete tab is disabled, and says why", async () => {
    await askToDelete();
    expect(button("Delete tab")).toHaveProperty("disabled", false);
    expect(
      screen.queryByText("A Dashboard keeps at least one Tab.")
    ).toBeNull();

    click("Delete");

    const remove = button("Delete tab");
    expect(remove).toHaveProperty("disabled", true);
    const hint = screen.getByText("A Dashboard keeps at least one Tab.");
    expect(remove.getAttribute("aria-describedby")).toBe(hint.id);
    fireEvent.click(remove);
    expect(confirmation()).toBeNull();
    expect(tabNames()).toEqual(["Orders", "Add tab"]);
  });

  it("has no accessibility violations while it asks", async () => {
    vi.useRealTimers();
    const { view } = await askToDelete();

    expect(confirmation()).toBeTruthy();
    expect((await axe(view.container)).violations).toEqual([]);
  });
});
