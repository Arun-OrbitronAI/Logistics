import { cleanup, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  createMemoryAdapter,
  Dashboard,
  type DashboardDocument,
} from "@arun-orbitronai/analytics-dashboard";
import {
  documentWith,
  renderDashboard,
  resolveLatest,
  stubWidget,
} from "./stubs";

afterEach(cleanup);

function twoTabs(activeTabId: string): DashboardDocument {
  const [overview] = documentWith("revenue").tabs;
  const [orders] = documentWith("orders").tabs;
  return {
    ...documentWith(),
    activeTabId,
    tabs: [overview, { ...orders, id: "orders-tab", name: "Orders" }],
  };
}

describe("<Dashboard>", () => {
  it("renders a Dashboard region inside the framework root", async () => {
    await renderDashboard([], documentWith());

    const dashboard = screen.getByRole("region", { name: "Dashboard" });
    expect(dashboard.classList.contains("ad-root")).toBe(true);
  });

  it("says plainly that a Tab has no widgets yet", async () => {
    await renderDashboard([], documentWith());

    expect(screen.getByText("No widgets yet.")).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
  });

  it("shows the active Tab's name and Placements, in order", async () => {
    const revenue = stubWidget("revenue");
    const orders = stubWidget("orders");
    const document = documentWith("orders", "revenue");
    await renderDashboard([revenue.widget, orders.widget], document);

    expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy();
    expect(
      screen
        .getAllByRole("article")
        .map((article) => within(article).getByRole("heading").textContent)
    ).toEqual(["Title of orders", "Title of revenue"]);
    expect(screen.queryByText("No widgets yet.")).toBeNull();
  });

  it("shows only the active Tab", async () => {
    const revenue = stubWidget("revenue");
    const orders = stubWidget("orders");
    await renderDashboard(
      [revenue.widget, orders.widget],
      twoTabs("orders-tab")
    );

    expect(screen.getByRole("heading", { name: "Orders" })).toBeTruthy();
    expect(
      screen.getByRole("article", { name: "Title of orders" })
    ).toBeTruthy();
    expect(
      screen.queryByRole("article", { name: "Title of revenue" })
    ).toBeNull();
    expect(revenue.fetches).toHaveLength(0);
  });

  it("shows the first Tab when the active one is missing", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], twoTabs("gone"));

    expect(screen.getByRole("heading", { name: "Overview" })).toBeTruthy();
  });

  it("leaves out a Placement whose Widget is not registered", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue", "unknown"));

    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("marks each Placement with the size it spans", async () => {
    const revenue = stubWidget("revenue");
    const document = documentWith("revenue");
    document.tabs[0].placements[0].size = { columns: 3, rows: 2 };
    await renderDashboard([revenue.widget], document);

    const article = screen.getByRole("article");
    expect(article.dataset.columns).toBe("3");
    expect(article.dataset.rows).toBe("2");
  });

  it("renders on the server as loading, before any load or fetch", () => {
    const revenue = stubWidget("revenue");

    const html = renderToString(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[revenue.widget]}
        adapter={createMemoryAdapter(documentWith("revenue"))}
      />
    );

    expect(html).toContain("Loading your Dashboard…");
    expect(revenue.fetches).toHaveLength(0);
  });

  it("has no accessibility violations", async () => {
    const revenue = stubWidget("revenue");
    const { container } = await renderDashboard(
      [revenue.widget],
      documentWith("revenue")
    );
    await resolveLatest(revenue, "42");

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
