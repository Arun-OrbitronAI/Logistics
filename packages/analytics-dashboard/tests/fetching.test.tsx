import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryAdapter,
  Dashboard,
} from "@arun-orbitronai/analytics-dashboard";
import {
  documentWith,
  rejectLatest,
  renderDashboard,
  resolveLatest,
  settle,
  stubWidget,
} from "./stubs";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-27T10:00:00Z") });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const TIME = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });

function refreshButton() {
  return screen.getByRole("button", { name: "Refresh Title of revenue" });
}

async function advance(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

describe("fetching a Placement's data", () => {
  it("shows when the data shown last arrived", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));
    await resolveLatest(revenue, "42");

    const time = screen.getByRole("article").querySelector("time");
    expect(time?.getAttribute("dateTime")).toBe("2026-12-27T10:00:00.000Z");
    expect(time?.textContent).toBe(
      TIME.format(new Date("2026-12-27T10:00:00Z"))
    );
    expect(time?.parentElement?.textContent).toBe(
      `Updated ${TIME.format(new Date("2026-12-27T10:00:00Z"))}`
    );

    vi.setSystemTime(new Date("2026-12-27T10:30:00Z"));
    fireEvent.click(refreshButton());
    await rejectLatest(revenue);
    expect(time?.getAttribute("dateTime")).toBe("2026-12-27T10:00:00.000Z");

    fireEvent.click(refreshButton());
    await resolveLatest(revenue, "43");
    expect(time?.getAttribute("dateTime")).toBe("2026-12-27T10:30:00.000Z");
  });

  it("refreshes by hand, busy and disabled until the data arrives", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));
    await resolveLatest(revenue, "42");
    expect(refreshButton().hasAttribute("disabled")).toBe(false);

    fireEvent.click(refreshButton());
    await settle();

    expect(revenue.fetches).toHaveLength(2);
    expect(refreshButton().hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("article").getAttribute("aria-busy")).toBe("true");
    expect(screen.getByText("Data: 42")).toBeTruthy();

    await resolveLatest(revenue, "43");
    expect(refreshButton().hasAttribute("disabled")).toBe(false);
    expect(screen.getByText("Data: 43")).toBeTruthy();
    expect(revenue.componentLoads()).toBe(1);
  });

  it("aborts a fetch a newer one replaces, and ignores how it ends", async () => {
    const document = documentWith("revenue");
    const before = stubWidget("revenue");
    const { rerender } = await renderDashboard([before.widget], document);
    const [slow] = before.fetches;

    const after = stubWidget("revenue");
    rerender(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[after.widget]}
        adapter={createMemoryAdapter(document)}
      />
    );
    await settle();
    expect(slow.context.signal.aborted).toBe(true);
    expect(after.fetches[0].context.signal.aborted).toBe(false);
    await resolveLatest(after, "new");
    slow.resolve("old");
    await settle();
    expect(screen.getByText("Data: new")).toBeTruthy();

    fireEvent.click(refreshButton());
    const [, slower] = after.fetches;
    const latest = stubWidget("revenue");
    rerender(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[latest.widget]}
        adapter={createMemoryAdapter(document)}
      />
    );
    await resolveLatest(latest, "newer");
    slower.reject(new Error("Too late."));
    await settle();
    expect(screen.getByText("Data: newer")).toBeTruthy();
    expect(screen.queryByText(/Could not refresh/)).toBeNull();
  });

  it("aborts the fetch in flight when the Dashboard unmounts", async () => {
    const revenue = stubWidget("revenue");
    const { unmount } = await renderDashboard(
      [revenue.widget],
      documentWith("revenue")
    );

    unmount();

    expect(revenue.fetches[0].context.signal.aborted).toBe(true);
  });

  it("polls on the Widget's interval, and stops when it unmounts", async () => {
    const revenue = stubWidget("revenue", { pollingIntervalMs: 5000 });
    const { unmount } = await renderDashboard(
      [revenue.widget],
      documentWith("revenue")
    );
    await resolveLatest(revenue, "1");

    await advance(4999);
    expect(revenue.fetches).toHaveLength(1);
    await advance(1);
    expect(revenue.fetches).toHaveLength(2);
    await resolveLatest(revenue, "2");
    expect(screen.getByText("Data: 2")).toBeTruthy();
    await advance(5000);
    expect(revenue.fetches).toHaveLength(3);
    await resolveLatest(revenue, "3");

    unmount();
    await advance(60_000);
    expect(revenue.fetches).toHaveLength(3);
  });

  it("lets a fetch slower than the interval finish, and skips the polls it spans", async () => {
    const revenue = stubWidget("revenue", { pollingIntervalMs: 5000 });
    await renderDashboard([revenue.widget], documentWith("revenue"));

    await advance(12_000);
    expect(revenue.fetches).toHaveLength(1);
    expect(revenue.fetches[0]?.context.signal.aborted).toBe(false);

    await resolveLatest(revenue, "1");
    expect(screen.getByText("Data: 1")).toBeTruthy();
    await advance(3000);
    expect(revenue.fetches).toHaveLength(2);
  });

  it("does not poll a Widget with no interval", async () => {
    const revenue = stubWidget("revenue");
    await renderDashboard([revenue.widget], documentWith("revenue"));

    await advance(60_000);

    expect(revenue.fetches).toHaveLength(1);
  });

  it("fetches again from a Widget registered anew under the same ID", async () => {
    const before = stubWidget("revenue");
    const document = documentWith("revenue");
    const { rerender } = await renderDashboard([before.widget], document);
    await resolveLatest(before, "before");

    const after = stubWidget("revenue", { pollingIntervalMs: 5000 });
    rerender(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[after.widget]}
        adapter={createMemoryAdapter(document)}
      />
    );
    await resolveLatest(after, "after");
    expect(screen.getByText("Data: after")).toBeTruthy();

    await advance(5000);
    expect(after.fetches).toHaveLength(2);
    expect(before.fetches).toHaveLength(1);
  });
});

describe("one store per Dashboard", () => {
  it("keeps two Dashboards' data apart", async () => {
    const revenue = stubWidget("revenue");
    const document = documentWith("revenue");
    render(
      <>
        <Dashboard
          canAccessWidget={() => true}
          widgets={[revenue.widget]}
          adapter={createMemoryAdapter(document)}
        />
        <Dashboard
          canAccessWidget={() => true}
          widgets={[revenue.widget]}
          adapter={createMemoryAdapter(document)}
        />
      </>
    );
    await settle();

    revenue.fetches[0].resolve("first");
    await settle();

    const [first, second] = screen.getAllByRole("article");
    expect(within(first).getByText("Data: first")).toBeTruthy();
    expect(within(second).getByText("Loading…")).toBeTruthy();
  });
});
