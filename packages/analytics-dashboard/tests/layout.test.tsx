import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  createMemoryAdapter,
  Dashboard,
  type DashboardDocument,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import {
  documentWith,
  renderDashboard,
  resolveLatest,
  settle,
  stubWidget,
} from "./stubs";
import { fakeViewport, restoreViewport, setPageHidden } from "./viewport";

let viewport: ReturnType<typeof fakeViewport>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-27T10:00:00Z") });
  viewport = fakeViewport();
});

afterEach(() => {
  cleanup();
  restoreViewport();
  vi.useRealTimers();
});

async function advance(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

function frame(widgetId: string) {
  return screen.getByRole("article", { name: `Title of ${widgetId}` });
}

/** Renders the Dashboard and brings `revenue` on screen, loaded. */
async function showRevenue(pollingIntervalMs?: number) {
  const revenue = stubWidget("revenue", { pollingIntervalMs });
  await renderDashboard([revenue.widget], documentWith("revenue"));
  await viewport.place(frame("revenue"), "on-screen");
  await resolveLatest(revenue, "1");
  return revenue;
}

describe("mounting Placements near the viewport", () => {
  it("loads a Placement far from the viewport only when it comes near", async () => {
    const revenue = stubWidget("revenue");
    const orders = stubWidget("orders");
    await renderDashboard(
      [revenue.widget, orders.widget],
      documentWith("revenue", "orders")
    );
    await viewport.place(frame("revenue"), "on-screen");

    expect(revenue.fetches).toHaveLength(1);
    expect(orders.fetches).toHaveLength(0);
    expect(orders.componentLoads()).toBe(0);
    expect(frame("orders").getAttribute("aria-busy")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Refresh Title of orders" })
    ).toHaveProperty("disabled", true);

    await viewport.place(frame("orders"), "near");

    expect(orders.fetches).toHaveLength(1);
    await resolveLatest(orders, "7");
    expect(screen.getByText("Data: 7")).toBeTruthy();
  });

  it("keeps a Placement mounted once it has been near", async () => {
    const revenue = await showRevenue();
    const article = frame("revenue");

    await viewport.place(article, "far");
    await advance(60_000);

    expect(screen.getByText("Data: 1")).toBeTruthy();
    expect(revenue.fetches).toHaveLength(1);

    await viewport.place(article, "near");
    expect(revenue.fetches).toHaveLength(1);
  });

  it("keeps a Placement's fetch going when it scrolls away mid-fetch", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));
    await viewport.place(frame("revenue"), "near");
    await viewport.place(frame("revenue"), "far");

    expect(revenue.fetches[0].context.signal.aborted).toBe(false);
    await resolveLatest(revenue, "1");
    expect(screen.getByText("Data: 1")).toBeTruthy();
  });

  it("has no accessibility violations before a Placement loads", async () => {
    vi.useRealTimers();
    const revenue = stubWidget("revenue");
    const { container } = await renderDashboard(
      [revenue.widget],
      documentWith("revenue")
    );

    expect((await axe(container)).violations).toEqual([]);
  });
});

describe("pausing polling", () => {
  it("polls only while the Placement is on screen", async () => {
    const revenue = await showRevenue(5000);

    await viewport.place(frame("revenue"), "near");
    await advance(20_000);
    expect(revenue.fetches).toHaveLength(1);

    await viewport.place(frame("revenue"), "on-screen");
    await advance(0);
    expect(revenue.fetches).toHaveLength(2);
    await resolveLatest(revenue, "2");
    await advance(4999);
    expect(revenue.fetches).toHaveLength(2);
    await advance(1);
    expect(revenue.fetches).toHaveLength(3);
  });

  it("polls only while the page is visible", async () => {
    const revenue = await showRevenue(5000);

    await setPageHidden(true);
    await advance(20_000);
    expect(revenue.fetches).toHaveLength(1);

    await setPageHidden(false);
    await advance(0);
    expect(revenue.fetches).toHaveLength(2);
  });

  it("does not poll while the page is hidden, even when it scrolls on screen", async () => {
    const revenue = await showRevenue(5000);
    await viewport.place(frame("revenue"), "far");
    await setPageHidden(true);

    await viewport.place(frame("revenue"), "on-screen");
    await advance(20_000);
    expect(revenue.fetches).toHaveLength(1);

    await setPageHidden(false);
    await advance(0);
    expect(revenue.fetches).toHaveLength(2);
  });

  it("does not poll off screen when the page is shown again", async () => {
    const revenue = await showRevenue(5000);
    await viewport.place(frame("revenue"), "near");
    await setPageHidden(true);

    await setPageHidden(false);
    await advance(20_000);

    expect(revenue.fetches).toHaveLength(1);
  });

  it("polls once per interval when the page says it is shown twice", async () => {
    const revenue = await showRevenue(5000);

    await setPageHidden(false);
    await setPageHidden(false);
    await advance(5000);

    expect(revenue.fetches).toHaveLength(2);
  });

  it("stops listening to the page once unmounted", async () => {
    const revenue = await showRevenue(5000);
    cleanup();

    await setPageHidden(true);
    await setPageHidden(false);
    await advance(20_000);

    expect(revenue.fetches).toHaveLength(1);
  });

  it("starts no poll while the page is hidden from the start", async () => {
    await setPageHidden(true);
    const revenue = await showRevenue(5000);

    await advance(20_000);

    expect(revenue.fetches).toHaveLength(1);
  });

  it("resumes a poll not yet due on its own schedule", async () => {
    const revenue = await showRevenue(5000);
    await advance(2000);

    await setPageHidden(true);
    await advance(1000);
    await setPageHidden(false);

    await advance(1999);
    expect(revenue.fetches).toHaveLength(1);
    await advance(1);
    expect(revenue.fetches).toHaveLength(2);
  });

  it("still refreshes by hand while off screen", async () => {
    const revenue = await showRevenue(5000);
    await viewport.place(frame("revenue"), "far");

    fireEvent.click(
      screen.getByRole("button", { name: "Refresh Title of revenue" })
    );
    await resolveLatest(revenue, "2");

    expect(screen.getByText("Data: 2")).toBeTruthy();
  });
});

describe("switching Tabs", () => {
  function twoTabs(): DashboardDocument {
    const [overview] = documentWith("revenue", "costs").tabs;
    const [orders] = documentWith("orders").tabs;
    return {
      ...documentWith(),
      tabs: [overview, { ...orders, id: "orders-tab", name: "Orders" }],
    };
  }

  function show(widgets: Widget[], document: DashboardDocument) {
    const adapter = createMemoryAdapter(document);
    return (activeTabId: string) => (
      <Dashboard
        canAccessWidget={() => true}
        widgets={widgets}
        adapter={adapter}
        activeTabId={activeTabId}
      />
    );
  }

  it("unmounts a Tab not shown, and shows its last data when it is shown again", async () => {
    const revenue = stubWidget("revenue", { pollingIntervalMs: 5000 });
    const costs = stubWidget("costs");
    const orders = stubWidget("orders");
    const tab = show([revenue.widget, costs.widget, orders.widget], twoTabs());
    const { rerender } = render(tab("overview"));
    await settle();
    await viewport.place(frame("revenue"), "on-screen");
    await resolveLatest(revenue, "42");

    rerender(tab("orders-tab"));
    await settle();
    expect(screen.getByRole("heading", { name: "Orders" })).toBeTruthy();
    expect(screen.queryByRole("article", { name: "Title of revenue" })).toBe(
      null
    );
    await advance(60_000);
    expect(revenue.fetches).toHaveLength(1);

    rerender(tab("overview"));
    await settle();
    expect(screen.getByText("Data: 42")).toBeTruthy();
    expect(revenue.fetches).toHaveLength(2);
    expect(costs.fetches).toHaveLength(0);
    await resolveLatest(revenue, "43");
    expect(screen.getByText("Data: 43")).toBeTruthy();
  });

  it("stops watching a Tab's Placements once it is not shown", async () => {
    const revenue = stubWidget("revenue");
    const orders = stubWidget("orders");
    const tab = show([revenue.widget, orders.widget], twoTabs());
    const { rerender } = render(tab("overview"));
    await settle();
    const article = frame("revenue");
    expect(viewport.watched(article)).toBe(true);

    rerender(tab("orders-tab"));
    await settle();

    expect(viewport.watched(article)).toBe(false);
  });

  it("aborts a fetch in flight on a Tab that stops being shown", async () => {
    const revenue = stubWidget("revenue");
    const orders = stubWidget("orders");
    const tab = show([revenue.widget, orders.widget], twoTabs());
    const { rerender } = render(tab("overview"));
    await settle();
    await viewport.place(frame("revenue"), "near");

    rerender(tab("orders-tab"));
    await settle();

    expect(revenue.fetches[0].context.signal.aborted).toBe(true);
  });

  it("shows the document's active Tab when no Tab is named", async () => {
    await renderDashboard([], { ...twoTabs(), activeTabId: "orders-tab" });

    expect(screen.getByRole("heading", { name: "Orders" })).toBeTruthy();
  });
});

describe("without IntersectionObserver", () => {
  it("loads and polls every Placement, as if on screen", async () => {
    restoreViewport();
    const revenue = stubWidget("revenue", { pollingIntervalMs: 5000 });
    await renderDashboard([revenue.widget], documentWith("revenue"));
    await resolveLatest(revenue, "1");

    await advance(5000);

    expect(revenue.fetches).toHaveLength(2);
  });
});
