import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  STAT_CARD_DEFAULT_SIZE,
  type StatCardData,
  type StatCardOptions,
  statCardWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { documentWith, renderDashboard } from "./stubs";

afterEach(cleanup);

async function showStatCard(
  data: StatCardData,
  options: Partial<StatCardOptions> = {}
) {
  const widget = statCardWidget({
    id: "revenue",
    meta: { title: "Revenue", description: "Revenue this month" },
    dataFetcher: async () => data,
    ...options,
  });
  const view = await renderDashboard([widget], documentWith("revenue"));
  return { view, frame: screen.getByRole("article", { name: "Revenue" }) };
}

describe("statCardWidget", () => {
  it("shows the figure, formatted as a number by default", async () => {
    const { frame } = await showStatCard({ value: 1234567.5 });

    expect(frame.dataset.state).toBe("ready");
    expect(within(frame).getByText("1,234,567.5")).toBeTruthy();
  });

  it("formats the figure and its change with the Product's formatValue", async () => {
    const { frame } = await showStatCard(
      { value: 1500, previous: 1200 },
      {
        formatValue: (value) => `USD ${value.toFixed(2)}`,
        comparisonLabel: "on last month",
      }
    );

    expect(within(frame).getByText("USD 1500.00")).toBeTruthy();
    expect(within(frame).getByText("+USD 300.00 on last month")).toBeTruthy();
  });

  it("shows a fall with a minus sign and no change with none", async () => {
    const fall = await showStatCard({ value: 900, previous: 1200 });
    expect(within(fall.frame).getByText("−300").textContent).toBe("−300");
    cleanup();

    const level = await showStatCard({ value: 900, previous: 900 });
    expect(within(level.frame).getByText("0")).toBeTruthy();
  });

  it("shows no change when there is no earlier figure", async () => {
    const { frame } = await showStatCard(
      { value: 5 },
      { comparisonLabel: "on last month" }
    );

    expect(within(frame).getByText("5")).toBeTruthy();
    expect(within(frame).queryByText(/on last month/)).toBeNull();
  });

  it("shows the note under the figure, with a change or without", async () => {
    const alone = await showStatCard({ value: 5, note: "Your tasks" });
    expect(within(alone.frame).getByText("Your tasks")).toBeTruthy();
    cleanup();

    const both = await showStatCard({
      value: 5,
      previous: 3,
      note: "Your tasks",
    });
    expect(within(both.frame).getByText("+2")).toBeTruthy();
    expect(within(both.frame).getByText("Your tasks")).toBeTruthy();
  });

  it("draws nothing for a note not given", async () => {
    const { frame } = await showStatCard({ value: 5 });

    const figure = within(frame).getByText("5");
    expect(figure.parentElement?.children).toHaveLength(1);
  });

  it("is empty when there is no figure", async () => {
    const { frame } = await showStatCard({ value: null, previous: 3 });

    expect(frame.dataset.state).toBe("empty");
    expect(within(frame).getByText("No data to show.")).toBeTruthy();
  });

  it("lets the Product decide what is empty", async () => {
    const zero = await showStatCard(
      { value: 0 },
      { isEmpty: (data) => data.value === 0 }
    );
    expect(zero.frame.dataset.state).toBe("empty");
    cleanup();

    const missing = await showStatCard(
      { value: null, previous: 3 },
      { isEmpty: () => false }
    );
    expect(within(missing.frame).getByText("—")).toBeTruthy();
    expect(within(missing.frame).queryByText(/−/)).toBeNull();
  });

  it("takes one Layout column and row by default", () => {
    expect(STAT_CARD_DEFAULT_SIZE).toEqual({ columns: 1, rows: 1 });
  });

  it("registers as a Widget, so a bad ID throws", () => {
    expect(() =>
      statCardWidget({
        id: "Bad ID",
        meta: { title: "Revenue", description: "" },
        dataFetcher: async () => ({ value: 1 }),
      })
    ).toThrow(/Bad ID/);
  });

  it("has no accessibility violations", async () => {
    const { view } = await showStatCard(
      { value: 1500, previous: 1200 },
      { comparisonLabel: "on last month" }
    );

    const results = await axe(view.container);
    expect(results.violations).toEqual([]);
  });
});
