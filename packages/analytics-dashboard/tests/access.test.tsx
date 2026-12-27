// Role-gated Widgets (issue #31, ADR 0009): the Product decides, through
// `canAccessWidget`, which Widgets the User sees. The Catalog lists only
// those; a revoked Placement is hidden with its gap closed, kept in the
// Dashboard document, and back where it was when access returns.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  Dashboard,
  type DashboardDocument,
} from "@arun-orbitronai/analytics-dashboard";
import { button, click, placementTitles, savedDocument } from "./editing";
import { recordingAdapter } from "./saving";
import { documentWith, settle, stubWidget } from "./stubs";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const revenue = stubWidget("revenue");
const costs = stubWidget("costs");
const orders = stubWidget("orders");
const stock = stubWidget("stock");
const widgets = [revenue.widget, costs.widget, orders.widget, stock.widget];

const permitting =
  (...widgetIds: string[]) =>
  (widgetId: string) =>
    widgetIds.includes(widgetId);

/** Renders a Dashboard, and returns how to render it again with new access. */
async function renderWith(
  canAccessWidget: (widgetId: string) => boolean,
  document: DashboardDocument = documentWith("revenue", "costs", "orders")
) {
  const storage = recordingAdapter(document);
  const shown = (access: (widgetId: string) => boolean) => (
    <Dashboard
      widgets={widgets}
      adapter={storage.adapter}
      canAccessWidget={access}
    />
  );
  const view = render(shown(canAccessWidget));
  await settle();
  return {
    storage,
    view,
    grant: async (access: (widgetId: string) => boolean) => {
      view.rerender(shown(access));
      await settle();
    },
  };
}

const catalogTitles = () =>
  within(screen.getByRole("dialog", { name: "Add widgets" }))
    .getAllByRole("checkbox")
    .map((box) => (box as HTMLInputElement).labels?.[0]?.textContent);

describe("a Widget the Product does not permit", () => {
  it("is not in the Catalog", async () => {
    const asked: string[] = [];
    await renderWith((widgetId) => {
      asked.push(widgetId);
      return widgetId !== "costs";
    });
    click("Customize");
    click("Add widgets");

    expect(catalogTitles()).toEqual([
      "Title of revenue",
      "Title of orders",
      "Title of stock",
    ]);
    expect(new Set(asked)).toEqual(
      new Set(["revenue", "costs", "orders", "stock"])
    );
  });

  it("leaves the Catalog empty when none is permitted", async () => {
    await renderWith(() => false);
    click("Customize");
    click("Add widgets");

    expect(screen.getByText("No widgets to add.")).toBeTruthy();
  });

  it("has its Placements hidden and the gap closed", async () => {
    vi.useRealTimers();
    const { view } = await renderWith(permitting("revenue", "orders"));

    expect(placementTitles()).toEqual(["Title of revenue", "Title of orders"]);
    const layout = view.container.querySelector(".ad-layout");
    expect(layout?.children).toHaveLength(2);
    expect(costs.fetches).toHaveLength(0);
    expect((await axe(view.container)).violations).toEqual([]);
  });

  it("leaves a Tab of only revoked Placements saying it has none", async () => {
    await renderWith(permitting("orders"), documentWith("revenue", "costs"));

    expect(placementTitles()).toEqual([]);
    expect(screen.getByText("No widgets yet.")).toBeTruthy();
  });

  it("is shown again, where it was, when access returns", async () => {
    const { grant } = await renderWith(permitting("revenue", "orders"));

    await grant(permitting("revenue", "costs", "orders"));

    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of costs",
      "Title of orders",
    ]);
  });

  it("is hidden as soon as access is revoked", async () => {
    const { grant } = await renderWith(() => true);
    expect(placementTitles()).toHaveLength(3);

    await grant(permitting("costs"));

    expect(placementTitles()).toEqual(["Title of costs"]);
  });

  it("stays in the saved document through an edit, and returns where it was", async () => {
    const { storage, grant } = await renderWith(
      permitting("revenue", "orders", "stock"),
      documentWith("revenue", "costs", "orders", "stock")
    );
    click("Customize");
    click("Remove Title of stock");

    expect(placementTitles()).toEqual(["Title of revenue", "Title of orders"]);
    const saved = await savedDocument(storage);
    expect(saved.tabs[0].placements.map(({ widgetId }) => widgetId)).toEqual([
      "revenue",
      "costs",
      "orders",
    ]);

    await grant(() => true);
    expect(placementTitles()).toEqual([
      "Title of revenue",
      "Title of costs",
      "Title of orders",
    ]);
    expect(button("Done")).toBeTruthy();
  });
});
