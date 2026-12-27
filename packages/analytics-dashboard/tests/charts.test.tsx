import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import {
  areaChartWidget,
  barChartWidget,
  CATEGORY_CHART_DEFAULT_SIZE,
  type CategoryChartData,
  type CategoryChartOptions,
  DONUT_CHART_DEFAULT_SIZE,
  type DonutChartData,
  type DonutChartOptions,
  donutChartWidget,
  lineChartWidget,
  MAX_SERIES,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { documentWith, renderDashboard } from "./stubs";

// As for a User who prefers reduced motion, Recharts draws its marks at once
// instead of animating them in.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: query === "(prefers-reduced-motion: reduce)",
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Key = "north" | "south";

const SERIES = [
  { key: "north", label: "North" },
  { key: "south", label: "South" },
] as const;

const DATA: CategoryChartData<Key> = {
  categories: [
    { label: "January", values: { north: 1200, south: 300 } },
    { label: "February", values: { north: 1500.5, south: 0 } },
  ],
};

const FACTORIES = {
  line: lineChartWidget,
  bar: barChartWidget,
  area: areaChartWidget,
};

// Where each kind draws a Series' marks, and how many it draws for DATA: a
// bar for each value above zero, one line or area for each Series.
const MARKS: Record<string, [selector: string, count: number]> = {
  line: [".recharts-line-curve", 2],
  bar: [".recharts-bar-rectangle path", 3],
  area: [".recharts-area-area", 2],
};

function options(
  data: CategoryChartData<Key>,
  more: Partial<CategoryChartOptions<Key>> = {}
): CategoryChartOptions<Key> {
  return {
    id: "loads",
    meta: { title: "Loads", description: "Loads by month" },
    series: SERIES,
    dataFetcher: async () => data,
    ...more,
  };
}

async function show(widget: ReturnType<typeof lineChartWidget>) {
  const view = await renderDashboard([widget], documentWith(widget.id));
  const frame = screen.getByRole("article", { name: "Loads" });
  // The chart's chunk is a dynamic import: it takes more than a few ticks.
  await waitFor(() => expect(frame.dataset.state).not.toBe("loading"));
  return { view, frame };
}

function showTable(frame: HTMLElement) {
  fireEvent.click(within(frame).getByRole("button", { name: "Show table" }));
  return within(frame).getByRole("table", { name: "Loads" });
}

/** What in the element a keyboard User could tab to, or that claims a role. */
function focusStops(element: HTMLElement) {
  return [
    ...element.querySelectorAll('[tabindex]:not([tabindex="-1"]), [role]'),
  ].map((stop) => stop.outerHTML.slice(0, 80));
}

/** Moves the pointer over the chart, as a User reading a value would. */
function hover(image: HTMLElement) {
  const wrapper = image.querySelector(".recharts-wrapper");
  if (!wrapper) throw new Error("The chart has no Recharts wrapper.");
  act(() => {
    fireEvent.mouseMove(wrapper, { clientX: 100, clientY: 100 });
  });
}

function cellTexts(table: HTMLElement) {
  return within(table)
    .getAllByRole("row")
    .map((row) =>
      [...row.querySelectorAll("th, td")].map((cell) => cell.textContent)
    );
}

describe.each(Object.entries(FACTORIES))("the %s chart", (kind, factory) => {
  it("draws an image labelled with the Widget's title", async () => {
    const { frame } = await show(factory(options(DATA)));

    expect(frame.dataset.state).toBe("ready");
    const image = within(frame).getByRole("img", { name: "Loads" });
    expect(image.querySelector("svg")).not.toBeNull();
  });

  it("draws each Series from its own values, in its chart token", async () => {
    const { frame } = await show(factory(options(DATA)));
    const image = within(frame).getByRole("img", { name: "Loads" });

    // Each Series' own marks, not the legend's icons.
    const [selector, count] = MARKS[kind];
    const marks = [...image.querySelectorAll(selector)];
    expect(marks).toHaveLength(count);

    const attribute = kind === "line" ? "stroke" : "fill";
    expect([
      ...new Set(marks.map((mark) => mark.getAttribute(attribute))),
    ]).toEqual(["var(--ad-chart-1)", "var(--ad-chart-2)"]);
    const shapes = marks.map((mark) => mark.getAttribute("d"));
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  it("draws in the theme's tokens, and formats its axis and tooltip", async () => {
    const { frame } = await show(
      factory(options(DATA, { formatValue: (value) => `${value} t` }))
    );
    const image = within(frame).getByRole("img", { name: "Loads" });

    // The categories along one axis, the formatted values up the other.
    const ticks = image.querySelectorAll(".recharts-cartesian-axis-tick-value");
    expect([...ticks].map((tick) => tick.textContent)).toEqual(
      expect.arrayContaining(["January", "February", "0 t"])
    );
    for (const tick of ticks) {
      expect(tick.getAttribute("fill")).toBe("var(--ad-muted-foreground)");
    }
    const lines = image.querySelectorAll(
      ".recharts-cartesian-axis-line, .recharts-cartesian-grid line"
    );
    expect(lines.length).toBeGreaterThan(2);
    for (const line of lines) {
      expect(line.getAttribute("stroke")).toBe("var(--ad-border)");
    }

    hover(image);
    const tooltip = image.querySelector<HTMLElement>(
      ".recharts-default-tooltip"
    );
    // Recharts follows the pointer on the next animation frame.
    await waitFor(() => expect(tooltip?.textContent).toContain("1200 t"));
    expect(tooltip?.style.background).toBe("var(--ad-popover)");
    expect(tooltip?.style.color).toBe("var(--ad-popover-foreground)");
    expect(tooltip?.style.border).toBe("1px solid var(--ad-border)");
    expect(tooltip?.style.borderRadius).toBe("var(--ad-radius)");
  });

  it("has no keyboard stop inside the image: Show table is the way in", async () => {
    const { frame } = await show(factory(options(DATA)));

    expect(focusStops(within(frame).getByRole("img"))).toEqual([]);
  });

  it("names each Series in its legend, in the order declared", async () => {
    const { frame } = await show(
      factory(options(DATA, { series: [SERIES[1], SERIES[0]] }))
    );
    const image = within(frame).getByRole("img", { name: "Loads" });

    const legend = image.querySelectorAll(".recharts-legend-item-text");
    expect([...legend].map((item) => item.textContent)).toEqual([
      "South",
      "North",
    ]);
  });

  it("shows its values as a table, formatted, from Show table", async () => {
    const { frame } = await show(
      factory(
        options(DATA, {
          formatValue: (value) => `${value} t`,
          categoryLabel: "Month",
        })
      )
    );
    const toggle = within(frame).getByRole("button", { name: "Show table" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    const table = showTable(frame);

    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(within(frame).queryByRole("img")).toBeNull();
    expect(cellTexts(table)).toEqual([
      ["Month", "North", "South"],
      ["January", "1200 t", "300 t"],
      ["February", "1500.5 t", "0 t"],
    ]);

    fireEvent.click(toggle);
    expect(within(frame).queryByRole("table")).toBeNull();
    expect(within(frame).getByRole("img", { name: "Loads" })).toBeTruthy();
  });

  it("formats as a number, under Category, by default", async () => {
    const { frame } = await show(factory(options(DATA)));

    const cells = cellTexts(showTable(frame));
    expect(cells[0][0]).toBe("Category");
    expect(cells[2]).toEqual(["February", "1,500.5", "0"]);
  });

  it("is empty when there are no categories", async () => {
    const { frame } = await show(factory(options({ categories: [] })));

    expect(frame.dataset.state).toBe("empty");
  });

  it("lets the Product name the toggle and decide what is empty", async () => {
    const { frame } = await show(
      factory(
        options(
          { categories: [] },
          { showTableLabel: "Als Tabelle", isEmpty: () => false }
        )
      )
    );

    expect(frame.dataset.state).toBe("ready");
    expect(
      within(frame).getByRole("button", { name: "Als Tabelle" })
    ).toBeTruthy();
  });

  it("spans two columns and two rows by default", async () => {
    expect(CATEGORY_CHART_DEFAULT_SIZE).toEqual({ columns: 2, rows: 2 });
  });

  it("has no accessibility violations, as a chart or a table", async () => {
    const { view, frame } = await show(factory(options(DATA)));
    expect((await axe(view.container)).violations).toEqual([]);

    showTable(frame);
    expect((await axe(view.container)).violations).toEqual([]);
  });
});

function donutOptions(
  data: DonutChartData<Key>,
  more: Partial<DonutChartOptions<Key>> = {}
): DonutChartOptions<Key> {
  return {
    id: "loads",
    meta: { title: "Loads", description: "Loads by region" },
    series: SERIES,
    dataFetcher: async () => data,
    ...more,
  };
}

describe("the donut chart", () => {
  it("draws a slice per Series in its chart token", async () => {
    const { frame } = await show(
      donutChartWidget(donutOptions({ values: { north: 3, south: 1 } }))
    );
    const image = within(frame).getByRole("img", { name: "Loads" });

    const slices = image.querySelectorAll(".recharts-pie-sector path");
    expect([...slices].map((slice) => slice.getAttribute("fill"))).toEqual([
      "var(--ad-chart-1)",
      "var(--ad-chart-2)",
    ]);
  });

  it("has no keyboard stop inside the image", async () => {
    const { frame } = await show(
      donutChartWidget(donutOptions({ values: { north: 3, south: 1 } }))
    );

    expect(focusStops(within(frame).getByRole("img"))).toEqual([]);
  });

  it("shows each Series' value in its table", async () => {
    const { frame } = await show(
      donutChartWidget(
        donutOptions(
          { values: { north: 3, south: 1 } },
          { formatValue: (value) => `${value} loads` }
        )
      )
    );

    expect(cellTexts(showTable(frame))).toEqual([
      ["North", "South"],
      ["3 loads", "1 loads"],
    ]);
  });

  it("is empty when no Series has a value above zero", async () => {
    const { frame } = await show(
      donutChartWidget(donutOptions({ values: { north: 0, south: 0 } }))
    );

    expect(frame.dataset.state).toBe("empty");
  });

  it("is not empty when one Series has a value", async () => {
    const { frame } = await show(
      donutChartWidget(donutOptions({ values: { north: 0, south: 2 } }))
    );

    expect(frame.dataset.state).toBe("ready");
  });

  it("spans one column and two rows by default", () => {
    expect(DONUT_CHART_DEFAULT_SIZE).toEqual({ columns: 1, rows: 2 });
  });

  it("has no accessibility violations", async () => {
    const { view, frame } = await show(
      donutChartWidget(donutOptions({ values: { north: 3, south: 1 } }))
    );
    expect((await axe(view.container)).violations).toEqual([]);

    showTable(frame);
    expect((await axe(view.container)).violations).toEqual([]);
  });
});

describe("registering a chart", () => {
  const series = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      key: `s${index}`,
      label: `Series ${index}`,
    }));

  it("takes up to five Series, one in each chart token", async () => {
    expect(MAX_SERIES).toBe(5);
    const five = series(5);
    const values = Object.fromEntries(five.map(({ key }) => [key, 1]));
    const { frame } = await show(
      lineChartWidget<string>({
        id: "loads",
        meta: { title: "Loads", description: "" },
        series: five,
        dataFetcher: async () => ({
          categories: [{ label: "January", values }],
        }),
      })
    );

    const icons = within(frame)
      .getByRole("img", { name: "Loads" })
      .querySelectorAll(".recharts-legend-icon");
    expect([...icons].map((icon) => icon.getAttribute("stroke"))).toEqual([
      "var(--ad-chart-1)",
      "var(--ad-chart-2)",
      "var(--ad-chart-3)",
      "var(--ad-chart-4)",
      "var(--ad-chart-5)",
    ]);
  });

  it.each([
    ["line", lineChartWidget],
    ["bar", barChartWidget],
    ["area", areaChartWidget],
  ])("throws for a %s chart with more than five Series", (_, factory) => {
    const loads: CategoryChartOptions<string> = options(DATA);
    expect(() => factory({ ...loads, series: series(6) })).toThrow(
      'Widget "loads" has 6 series: a chart takes from 1 to 5.'
    );
  });

  it("throws for a donut with more than five Series, or none", () => {
    const donut = (count: number) =>
      donutChartWidget<string>({
        id: "loads",
        meta: { title: "Loads", description: "" },
        series: series(count),
        dataFetcher: async () => ({ values: {} }),
      });

    expect(() => donut(6)).toThrow(/6 series/);
    expect(() => donut(0)).toThrow(/0 series/);
    expect(() => donut(1)).not.toThrow();
  });

  it("throws for two Series with one key", () => {
    expect(() =>
      barChartWidget({
        ...options(DATA),
        series: [SERIES[0], { key: "north", label: "Also north" }],
      })
    ).toThrow('Widget "loads" has two series with the key "north".');
  });

  it("registers as a Widget, so a bad ID throws", () => {
    expect(() => areaChartWidget({ ...options(DATA), id: "Bad ID" })).toThrow(
      /Bad ID/
    );
  });
});
