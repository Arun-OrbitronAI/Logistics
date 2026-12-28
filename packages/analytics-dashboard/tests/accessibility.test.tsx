// Accessibility acceptance (issue #36): axe finds no AA issue in any state
// of the framework's interface. Each area's own test file runs axe on its
// main state; this file covers the states those leave out, so that every
// state the User can reach is checked. Colour contrast, which jsdom cannot
// compute, is checked on the tokens in contrast.test.ts.
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  Dashboard,
  type PersistenceAdapter,
} from "@arun-orbitronai/analytics-dashboard";
import {
  dataTableWidget,
  statCardWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { click, renderEditable, twoTabs } from "./editing";
import { advance, named } from "./saving";
import {
  documentWith,
  rejectLatest,
  renderDashboard,
  resolveLatest,
  settle,
  stubWidget,
} from "./stubs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Runs axe on real timers: it schedules its own, which a fake clock holds. */
async function violations(container: HTMLElement) {
  vi.useRealTimers();
  return (await axe(container)).violations;
}

const neverLoads: PersistenceAdapter = {
  load: () => new Promise(() => {}),
  save: () => new Promise(() => {}),
};

describe("the Dashboard document, before it is shown", () => {
  it("has no accessibility violations while it loads", async () => {
    const { container } = render(
      <Dashboard
        canAccessWidget={() => true}
        widgets={[]}
        adapter={neverLoads}
      />
    );
    await settle();

    expect(screen.getByText("Loading your Dashboard…")).toBeTruthy();
    expect(await violations(container)).toEqual([]);
  });

  it("has no accessibility violations when it fails to load", async () => {
    const failing: PersistenceAdapter = {
      load: () => Promise.reject(new Error("Offline.")),
      save: () => new Promise(() => {}),
    };
    const { container } = render(
      <Dashboard canAccessWidget={() => true} widgets={[]} adapter={failing} />
    );
    await settle();

    expect(
      screen.getByText("Your Dashboard could not be loaded.")
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(await violations(container)).toEqual([]);
  });
});

describe("saving", () => {
  async function renamed() {
    vi.useFakeTimers();
    const rendered = await renderEditable([], named("Overview"));
    click("Customize");
    fireEvent.change(screen.getByRole("textbox", { name: "Tab name" }), {
      target: { value: "Mine" },
    });
    fireEvent.submit(screen.getByRole("form", { name: "Tab settings" }));
    return rendered;
  }

  it("has no accessibility violations while a save is in flight", async () => {
    const { storage, view } = await renamed();
    storage.then("hold");
    await advance(1000);

    expect(screen.getByRole("status").textContent).toBe("Saving…");
    expect(await violations(view.container)).toEqual([]);
  });

  it("has no accessibility violations once saved", async () => {
    const { view } = await renamed();
    await advance(1000);

    expect(screen.getByRole("status").textContent).toBe("All changes saved.");
    expect(await violations(view.container)).toEqual([]);
  });

  it("has no accessibility violations while a failed save waits to retry", async () => {
    const { storage, view } = await renamed();
    storage.then("fail");
    await advance(1000);

    expect(screen.getByRole("button", { name: "Retry now" })).toBeTruthy();
    expect(await violations(view.container)).toEqual([]);
  });
});

describe("Edit mode", () => {
  it("has no accessibility violations with a Tab's Move menu open", async () => {
    const { view } = await renderEditable(
      ["revenue", "orders"].map((id) => stubWidget(id).widget),
      twoTabs()
    );
    click("Customize");
    click("Move tab Overview");

    expect(
      screen.getByRole("list", { name: "Move tab Overview" })
    ).toBeTruthy();
    expect(await violations(view.container)).toEqual([]);
  });

  it("has no accessibility violations with one Tab, which cannot be deleted", async () => {
    const { view } = await renderEditable([], named("Overview"));
    click("Customize");

    expect(
      screen
        .getByRole("button", { name: "Delete tab" })
        .hasAttribute("disabled")
    ).toBe(true);
    expect(await violations(view.container)).toEqual([]);
  });

  it("has no accessibility violations with no Widgets to add", async () => {
    const { view } = await renderEditable([], twoTabs());
    click("Customize");
    click("Add widgets");

    expect(screen.getByText("No widgets to add.")).toBeTruthy();
    expect(await violations(view.container)).toEqual([]);
  });
});

describe("a Placement's Frame", () => {
  const frame = (id: string) =>
    screen.getByRole("article", { name: `Title of ${id}` });

  it("has no accessibility violations while it refreshes", async () => {
    const revenue = stubWidget("revenue");
    const { container } = await renderDashboard(
      [revenue.widget],
      documentWith("revenue")
    );
    await resolveLatest(revenue, "42");
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh Title of revenue" })
    );
    await settle();

    expect(frame("revenue").getAttribute("aria-busy")).toBe("true");
    expect(await violations(container)).toEqual([]);
  });

  it("has no accessibility violations when its Widget breaks as it renders", async () => {
    const broken = stubWidget("broken", {
      loadComponent: async () =>
        function Throwing(): never {
          throw new Error("The Widget broke.");
        },
    });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = await renderDashboard(
      [broken.widget],
      documentWith("broken")
    );
    await resolveLatest(broken, "42");
    quiet.mockRestore();

    expect(frame("broken").dataset.state).toBe("error");
    expect(await violations(container)).toEqual([]);
  });

  it("has no accessibility violations when its component fails to load", async () => {
    const missing = stubWidget("missing", {
      loadComponent: () => Promise.reject(new Error("No chunk.")),
    });
    const { container } = await renderDashboard(
      [missing.widget],
      documentWith("missing")
    );
    await resolveLatest(missing, "42");

    expect(frame("missing").dataset.state).toBe("error");
    expect(await violations(container)).toEqual([]);
  });

  it("has no accessibility violations after a failed first fetch is retried", async () => {
    const revenue = stubWidget("revenue");
    const { container } = await renderDashboard(
      [revenue.widget],
      documentWith("revenue")
    );
    await rejectLatest(revenue);
    fireEvent.click(
      within(frame("revenue")).getByRole("button", { name: "Retry" })
    );
    await settle();

    expect(frame("revenue").dataset.state).toBe("loading");
    expect(await violations(container)).toEqual([]);
  });
});

describe("the Base Widgets, in their other states", () => {
  it("has no accessibility violations for an empty stat card", async () => {
    const widget = statCardWidget({
      id: "revenue",
      meta: { title: "Revenue", description: "Revenue this month" },
      dataFetcher: async () => ({ value: null }),
    });
    const { container } = await renderDashboard(
      [widget],
      documentWith("revenue")
    );
    await act(() => vi.waitFor(() => screen.getByText(/no data/i)));

    expect(await violations(container)).toEqual([]);
  });

  it("has no accessibility violations for a data table no row matches", async () => {
    const widget = dataTableWidget<"lane">({
      id: "lanes",
      meta: { title: "Lanes", description: "Loads by lane" },
      columns: [{ key: "lane", label: "Lane" }],
      dataFetcher: async () => ({ rows: [{ lane: "North" }] }),
    });
    const { container } = await renderDashboard(
      [widget],
      documentWith("lanes")
    );
    await act(() =>
      vi.waitFor(() => screen.getByRole("searchbox", { name: "Filter rows" }))
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Filter rows" }), {
      target: { value: "nowhere" },
    });

    expect(await violations(container)).toEqual([]);
  });
});
