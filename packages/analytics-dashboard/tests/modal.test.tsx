// The Catalog and the conflict dialog are modal: Tab and Shift+Tab stay
// inside them, and only the Catalog closes on Escape.
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { button, click, renderEditable, twoTabs } from "./editing";
import { advance, named, recordingAdapter, renderSession } from "./saving";
import { stubWidget } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const tab = (shiftKey = false) =>
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: "Tab",
    shiftKey,
  });

async function openCatalog() {
  await renderEditable(
    [stubWidget("revenue").widget, stubWidget("orders").widget],
    twoTabs()
  );
  click("Customize");
  click("Add widgets");
  const catalog = screen.getByRole("dialog", { name: "Add widgets" });
  return {
    checkbox: (name: string) => within(catalog).getByRole("checkbox", { name }),
    cancel: within(catalog).getByRole("button", { name: "Cancel" }),
  };
}

describe("a modal dialog", () => {
  it("takes Tab from its last control back to its first, skipping a disabled one", async () => {
    const { checkbox, cancel } = await openCatalog();
    cancel.focus();

    // `false`: the dialog moved focus itself.
    expect(tab()).toBe(false);

    expect(document.activeElement).toBe(checkbox("Title of revenue"));
  });

  it("takes Shift+Tab from its first control to its last", async () => {
    const { checkbox, cancel } = await openCatalog();
    expect(document.activeElement).toBe(checkbox("Title of revenue"));

    expect(tab(true)).toBe(false);

    expect(document.activeElement).toBe(cancel);
  });

  it("leaves Tab alone between its controls", async () => {
    const { checkbox } = await openCatalog();

    expect(tab()).toBe(true);
    checkbox("Title of orders").focus();
    expect(tab(true)).toBe(true);
    expect(tab()).toBe(true);

    expect(document.activeElement).toBe(checkbox("Title of orders"));
  });

  it("closes the Catalog on Escape, but not the conflict dialog", async () => {
    await openCatalog();
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Escape",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();

    const storage = recordingAdapter(named("Overview"));
    const { edit } = await renderSession(storage.adapter);
    await storage.saveElsewhere(named("Theirs"));
    edit("Mine");
    await advance(1000);
    expect(document.activeElement).toBe(button("Keep mine"));
    fireEvent.keyDown(button("Keep mine"), { key: "Escape" });
    expect(screen.getByRole("alertdialog")).toBeTruthy();

    expect(tab()).toBe(false);
    expect(document.activeElement).toBe(button("Use the saved Dashboard"));
  });
});
