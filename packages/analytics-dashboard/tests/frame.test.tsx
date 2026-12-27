import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  documentWith,
  rejectLatest,
  renderDashboard,
  resolveLatest,
  settle,
  stubWidget,
} from "./stubs";

afterEach(cleanup);

function frame(id: string) {
  return screen.getByRole("article", { name: `Title of ${id}` });
}

describe("a Placement's Frame (ADR 0010)", () => {
  it("shows a busy loading state until the data arrives", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));

    const article = frame("revenue");
    expect(article.getAttribute("aria-busy")).toBe("true");
    expect(article.dataset.state).toBe("loading");
    expect(within(article).getByText("Loading…")).toBeTruthy();
    expect(within(article).queryByText(/Updated/)).toBeNull();
    expect(revenue.props).toEqual([]);
  });

  it("gives the Widget's component only its data", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));

    await resolveLatest(revenue, "42");

    const article = frame("revenue");
    expect(within(article).getByText("Data: 42")).toBeTruthy();
    expect(within(article).queryByText("Loading…")).toBeNull();
    expect(article.getAttribute("aria-busy")).toBe("false");
    expect(revenue.props.at(-1)).toEqual({ data: "42" });
    expect(article.dataset.state).toBe("ready");
  });

  it("passes the fetcher a signal and the Widget and Placement IDs", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));

    const [{ context }] = revenue.fetches;
    expect(context.signal).toBeInstanceOf(AbortSignal);
    expect(context.widgetId).toBe("revenue");
    expect(context.placementId).toBe("placement-revenue");
  });

  it("loads the component alongside the data, and shows neither alone", async () => {
    let finishLoad: () => void = () => {};
    const revenue = stubWidget("revenue", {
      loadComponent: () =>
        new Promise((resolve) => {
          finishLoad = () => resolve(({ data }) => <p>Data: {data}</p>);
        }),
    });
    await renderDashboard([revenue.widget], documentWith("revenue"));
    expect(revenue.fetches).toHaveLength(1);

    await resolveLatest(revenue, "42");
    expect(within(frame("revenue")).getByText("Loading…")).toBeTruthy();

    finishLoad();
    await resolveLatest(revenue, "42");
    expect(within(frame("revenue")).getByText("Data: 42")).toBeTruthy();
  });

  it("says plainly when the Widget finds its data empty", async () => {
    const seen: string[] = [];
    const revenue = stubWidget("revenue", {
      isEmpty: (data) => {
        seen.push(data);
        return data === "";
      },
    });
    await renderDashboard([revenue.widget], documentWith("revenue"));

    await resolveLatest(revenue, "");

    expect(within(frame("revenue")).getByText("No data to show.")).toBeTruthy();
    expect(revenue.props).toEqual([]);
    expect(seen).toContain("");
    expect(frame("revenue").dataset.state).toBe("empty");
  });

  it("shows an error with Retry when the first fetch fails", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));

    await rejectLatest(revenue);

    const article = frame("revenue");
    expect(
      within(article).getByText("This widget could not load.")
    ).toBeTruthy();
    expect(within(article).queryByText(/Could not refresh/)).toBeNull();
    expect(within(article).queryByText("Loading…")).toBeNull();
    expect(article.getAttribute("aria-busy")).toBe("false");

    expect(article.dataset.state).toBe("error");

    fireEvent.click(within(article).getByRole("button", { name: "Retry" }));
    await settle();
    expect(article.dataset.state).toBe("loading");
    expect(within(article).getByText("Loading…")).toBeTruthy();
    expect(within(article).queryByRole("button", { name: "Retry" })).toBeNull();
    expect(
      within(article).queryByText("This widget could not load.")
    ).toBeNull();

    await resolveLatest(revenue, "42");

    expect(revenue.fetches).toHaveLength(2);
    expect(within(article).getByText("Data: 42")).toBeTruthy();
    expect(
      within(article).queryByText("This widget could not load.")
    ).toBeNull();
  });

  it("shows an error when the component fails to load, and loads it again on Retry", async () => {
    let attempts = 0;
    const revenue = stubWidget("revenue", {
      loadComponent: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("The chunk failed.");
        return ({ data }) => <p>Data: {data}</p>;
      },
    });
    await renderDashboard([revenue.widget], documentWith("revenue"));
    await resolveLatest(revenue, "42");
    expect(
      within(frame("revenue")).getByText("This widget could not load.")
    ).toBeTruthy();

    fireEvent.click(
      within(frame("revenue")).getByRole("button", { name: "Retry" })
    );
    await resolveLatest(revenue, "42");

    expect(attempts).toBe(2);
    expect(within(frame("revenue")).getByText("Data: 42")).toBeTruthy();
  });

  it("keeps one Placement's error to itself", async () => {
    const revenue = stubWidget("revenue");
    const orders = stubWidget("orders");
    await renderDashboard(
      [revenue.widget, orders.widget],
      documentWith("revenue", "orders")
    );

    await rejectLatest(revenue);
    await resolveLatest(orders, "7");

    expect(
      within(frame("revenue")).getByText("This widget could not load.")
    ).toBeTruthy();
    expect(within(frame("orders")).getByText("Data: 7")).toBeTruthy();
  });

  it("keeps a Widget that throws while it renders to its own Placement, and renders it again on Retry", async () => {
    let throws = true;
    const revenue = stubWidget("revenue", {
      loadComponent: async () =>
        function Throwing({ data }: { data: string }) {
          if (throws) throw new Error("The Widget broke.");
          return <p>Data: {data}</p>;
        },
    });
    const orders = stubWidget("orders");
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await renderDashboard(
      [revenue.widget, orders.widget],
      documentWith("revenue", "orders")
    );

    await resolveLatest(revenue, "42");
    await resolveLatest(orders, "7");
    quiet.mockRestore();

    const article = frame("revenue");
    expect(article.dataset.state).toBe("error");
    expect(
      within(article).getByText("This widget could not load.")
    ).toBeTruthy();
    expect(within(frame("orders")).getByText("Data: 7")).toBeTruthy();

    throws = false;
    fireEvent.click(within(article).getByRole("button", { name: "Retry" }));
    await resolveLatest(revenue, "43");
    expect(within(frame("revenue")).getByText("Data: 43")).toBeTruthy();
  });

  it("keeps the last data, marked stale, when a refresh fails", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));
    await resolveLatest(revenue, "42");
    expect(
      within(frame("revenue")).queryByText(/Could not refresh/)
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Refresh Title of revenue" })
    );
    await rejectLatest(revenue);

    const article = frame("revenue");
    expect(within(article).getByText("Data: 42")).toBeTruthy();
    expect(
      within(article).getByText(
        "Could not refresh: this data may be out of date."
      )
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Refresh Title of revenue" })
    );
    await resolveLatest(revenue, "43");
    expect(within(article).getByText("Data: 43")).toBeTruthy();
    expect(within(article).queryByText(/Could not refresh/)).toBeNull();
  });

  it("has no accessibility violations in any state", async () => {
    const loading = stubWidget("loading");
    const ready = stubWidget("ready");
    const empty = stubWidget("empty", { isEmpty: () => true });
    const failed = stubWidget("failed");
    const { container } = await renderDashboard(
      [loading.widget, ready.widget, empty.widget, failed.widget],
      documentWith("loading", "ready", "empty", "failed")
    );
    await resolveLatest(ready, "1");
    await resolveLatest(empty, "");
    await rejectLatest(failed);
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh Title of ready" })
    );
    await rejectLatest(ready);

    expect(within(frame("ready")).getByText(/Could not refresh/)).toBeTruthy();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
