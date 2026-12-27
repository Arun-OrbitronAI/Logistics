import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  DATA_TABLE_DEFAULT_SIZE,
  type DataTableData,
  type DataTableOptions,
  dataTableWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { documentWith, renderDashboard } from "./stubs";

afterEach(cleanup);

type Key = "lane" | "loads" | "carrier";

const ROWS: DataTableData<Key>["rows"] = [
  { lane: "Lane 10", loads: 1200, carrier: "Beta" },
  { lane: "Lane 2", loads: 85, carrier: "alpha" },
  { lane: "Lane 1", loads: 300, carrier: "Gamma" },
];

async function showDataTable(
  rows: DataTableData<Key>["rows"] = ROWS,
  options: Partial<DataTableOptions<Key>> = {}
) {
  const widget = dataTableWidget<Key>({
    id: "lanes",
    meta: { title: "Lanes", description: "Loads by lane" },
    columns: [
      { key: "lane", label: "Lane" },
      { key: "loads", label: "Loads" },
      { key: "carrier", label: "Carrier" },
    ],
    dataFetcher: async () => ({ rows }),
    ...options,
  });
  const view = await renderDashboard([widget], documentWith("lanes"));
  return { view, frame: screen.getByRole("article", { name: "Lanes" }) };
}

/** Each body row's cells, as the User reads them. */
function shownRows() {
  const table = screen.getByRole("table", { name: "Lanes" });
  const [, ...body] = within(table).getAllByRole("row");
  return body.map((row) =>
    within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent)
  );
}

function header(name: string) {
  return screen.getByRole("columnheader", { name: new RegExp(`^${name}`) });
}

function sortBy(name: string) {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
}

function filter(text: string) {
  fireEvent.change(screen.getByRole("searchbox", { name: "Filter rows" }), {
    target: { value: text },
  });
}

describe("dataTableWidget", () => {
  it("shows every row, in the order given, under the column labels", async () => {
    await showDataTable();

    const headings = screen
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent);
    expect(headings).toEqual(["Lane", "Loads", "Carrier"]);
    expect(shownRows()).toEqual([
      ["Lane 10", "1,200", "Beta"],
      ["Lane 2", "85", "alpha"],
      ["Lane 1", "300", "Gamma"],
    ]);
    for (const name of ["Lane", "Loads", "Carrier"]) {
      expect(header(name).getAttribute("aria-sort")).toBeNull();
    }
  });

  it("formats each number cell with the Product's formatValue, told its column", async () => {
    await showDataTable(ROWS, {
      formatValue: (value, key) => `${key}: ${value.toFixed(1)}`,
    });

    expect(shownRows().map((row) => row[1])).toEqual([
      "loads: 1200.0",
      "loads: 85.0",
      "loads: 300.0",
    ]);
  });

  it("sorts numbers by value, ascending then descending", async () => {
    await showDataTable();

    sortBy("Loads");
    expect(shownRows().map((row) => row[1])).toEqual(["85", "300", "1,200"]);
    expect(header("Loads").getAttribute("aria-sort")).toBe("ascending");
    expect(header("Loads").textContent).toBe("Loads ↑");

    sortBy("Loads");
    expect(shownRows().map((row) => row[1])).toEqual(["1,200", "300", "85"]);
    expect(header("Loads").getAttribute("aria-sort")).toBe("descending");
    expect(header("Loads").textContent).toBe("Loads ↓");

    sortBy("Loads");
    expect(header("Loads").getAttribute("aria-sort")).toBe("ascending");
  });

  it("sorts text whatever its case, with the numbers in it in order", async () => {
    await showDataTable();

    sortBy("Lane");
    expect(shownRows().map((row) => row[0])).toEqual([
      "Lane 1",
      "Lane 2",
      "Lane 10",
    ]);

    sortBy("Carrier");
    expect(shownRows().map((row) => row[2])).toEqual([
      "alpha",
      "Beta",
      "Gamma",
    ]);
    expect(header("Carrier").getAttribute("aria-sort")).toBe("ascending");
    expect(header("Lane").getAttribute("aria-sort")).toBeNull();
    expect(header("Lane").textContent).toBe("Lane");
  });

  it("sorts numbers by value, not as text", async () => {
    await showDataTable([
      { lane: "A", loads: 2.5, carrier: "Beta" },
      { lane: "B", loads: -10, carrier: "Beta" },
      { lane: "C", loads: 2.25, carrier: "Beta" },
    ]);

    sortBy("Loads");

    expect(shownRows().map((row) => row[1])).toEqual(["-10", "2.25", "2.5"]);
  });

  it("sorts a column of numbers and text with the numbers first", async () => {
    await showDataTable(
      [12, "n/a", 3, "none", 40, "Lane", 7].map((loads, index) => ({
        lane: `L${index}`,
        loads,
        carrier: "Beta",
      }))
    );

    sortBy("Loads");
    expect(shownRows().map((row) => row[1])).toEqual([
      "3",
      "7",
      "12",
      "40",
      "Lane",
      "n/a",
      "none",
    ]);
    sortBy("Loads");
    expect(shownRows().map((row) => row[1])).toEqual([
      "none",
      "n/a",
      "Lane",
      "40",
      "12",
      "7",
      "3",
    ]);
  });

  it("sorts the numbers before text that would collate ahead of them", async () => {
    await showDataTable(
      [12, "—", 2.25, "2.3", "-", 3].map((loads, index) => ({
        lane: `L${index}`,
        loads,
        carrier: "Beta",
      }))
    );

    sortBy("Loads");
    expect(shownRows().map((row) => row[1])).toEqual([
      "2.25",
      "3",
      "12",
      "-",
      "—",
      "2.3",
    ]);
  });

  it("keeps rows with equal cells in the order given, either way", async () => {
    await showDataTable([
      { lane: "A", loads: 1, carrier: "Same" },
      { lane: "B", loads: 1, carrier: "Same" },
      { lane: "C", loads: 1, carrier: "Same" },
    ]);
    sortBy("Carrier");
    expect(shownRows().map((row) => row[0])).toEqual(["A", "B", "C"]);
    sortBy("Carrier");
    expect(shownRows().map((row) => row[0])).toEqual(["A", "B", "C"]);
    sortBy("Loads");
    sortBy("Loads");
    expect(shownRows().map((row) => row[0])).toEqual(["A", "B", "C"]);
  });

  it("starts a newly chosen column ascending", async () => {
    await showDataTable();

    sortBy("Loads");
    sortBy("Loads");
    sortBy("Lane");

    expect(header("Lane").getAttribute("aria-sort")).toBe("ascending");
    expect(shownRows().map((row) => row[0])).toEqual([
      "Lane 1",
      "Lane 2",
      "Lane 10",
    ]);
  });

  it("keeps the rows that contain the filter in any shown cell, whatever its case", async () => {
    await showDataTable();

    filter("  GAMMA ");
    expect(shownRows()).toEqual([["Lane 1", "300", "Gamma"]]);

    filter("1,2");
    expect(shownRows()).toEqual([["Lane 10", "1,200", "Beta"]]);

    filter("");
    expect(shownRows()).toHaveLength(3);
  });

  it("sorts the filtered rows", async () => {
    await showDataTable();

    filter("Lane 1");
    sortBy("Loads");

    expect(shownRows().map((row) => row[0])).toEqual(["Lane 1", "Lane 10"]);
  });

  it("says so when no row contains the filter", async () => {
    const { frame } = await showDataTable();
    expect(within(frame).queryByText("No rows match the filter.")).toBeNull();

    filter("nothing like this");

    expect(shownRows()).toEqual([]);
    expect(within(frame).getByText("No rows match the filter.")).toBeTruthy();
  });

  it("takes the Product's labels for the filter and for no match", async () => {
    await showDataTable(ROWS, {
      filterLabel: "Find a lane",
      noMatchLabel: "No lane matches.",
    });

    fireEvent.change(screen.getByRole("searchbox", { name: "Find a lane" }), {
      target: { value: "nothing like this" },
    });

    expect(screen.getByText("No lane matches.")).toBeTruthy();
  });

  it("is empty with no rows, unless the Product decides otherwise", async () => {
    const empty = await showDataTable([]);
    expect(empty.frame.dataset.state).toBe("empty");
    cleanup();

    const shown = await showDataTable([], { isEmpty: () => false });
    expect(shown.frame.dataset.state).toBe("ready");
  });

  it("is ready with rows", async () => {
    const { frame } = await showDataTable();

    expect(frame.dataset.state).toBe("ready");
  });

  it("takes two Layout columns and rows by default", () => {
    expect(DATA_TABLE_DEFAULT_SIZE).toEqual({ columns: 2, rows: 2 });
  });

  it("has no accessibility violations, sorted and filtered", async () => {
    const { view } = await showDataTable();
    sortBy("Loads");
    filter("Lane");

    const results = await axe(view.container);
    expect(results.violations).toEqual([]);
  });
});
