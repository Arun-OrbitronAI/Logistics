// The Base Widgets in the Dashboard's language (issue #33, ADR 0020): a label
// or a format the Product did not register comes from `messages` and
// `locale`, and `useLanguage` gives a Product's own Widget the same.
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  createMemoryAdapter,
  Dashboard,
  defineWidget,
  useLanguage,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import {
  dataTableWidget,
  donutChartWidget,
  lineChartWidget,
  statCardWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { FRENCH } from "./french";
import { documentWith } from "./stubs";

afterEach(cleanup);

const meta = { title: "Loads", description: "Loads by lane" };
const id = "loads";

async function show(widget: Widget, locale: string) {
  const adapter = createMemoryAdapter(documentWith(id));
  const at = (shownLocale: string) => (
    <Dashboard
      canAccessWidget={() => true}
      widgets={[widget]}
      adapter={adapter}
      messages={FRENCH}
      locale={shownLocale}
    />
  );
  const view = render(at(locale));
  return { showIn: (next: string) => view.rerender(at(next)) };
}

const cells = () => screen.getAllByRole("cell").map((cell) => cell.textContent);

describe("a StatCard", () => {
  it("writes its figure and change for the locale, and again when it changes", async () => {
    const { showIn } = await show(
      statCardWidget({
        id,
        meta,
        dataFetcher: async () => ({ value: 1234.5, previous: 0 }),
      }),
      "de-DE"
    );
    expect(await screen.findByText("1.234,5")).toBeTruthy();
    expect(screen.getByText("+1.234,5")).toBeTruthy();

    showIn("en-US");
    expect(screen.getByText("1,234.5")).toBeTruthy();
  });
});

describe("a DataTable", () => {
  const columns = [
    { key: "lane", label: "Lane" },
    { key: "loads", label: "Loads" },
  ] as const;
  const dataFetcher = async () => ({
    rows: [
      { lane: "zebra", loads: 1234.5 },
      { lane: "ärta", loads: 2 },
    ],
  });

  it("has the Product's labels, and numbers for the locale", async () => {
    await show(dataTableWidget({ id, meta, columns, dataFetcher }), "de-DE");
    await screen.findByRole("table");
    expect(cells()).toEqual(["zebra", "1.234,5", "ärta", "2"]);

    const filter = screen.getByRole("searchbox", {
      name: "Filtrer les lignes",
    });
    fireEvent.change(filter, { target: { value: "nothing" } });
    expect(screen.getByText("Aucune ligne ne correspond.")).toBeTruthy();
  });

  it("sorts text in the locale's order", async () => {
    const table = dataTableWidget({ id, meta, columns, dataFetcher });
    const { showIn } = await show(table, "de-DE");
    fireEvent.click(await screen.findByRole("button", { name: "Lane" }));
    expect(cells()[0]).toBe("ärta");

    // Swedish puts ä after z.
    showIn("sv-SE");
    expect(cells()[0]).toBe("zebra");
  });

  it("keeps the labels and format registered with it", async () => {
    await show(
      dataTableWidget({
        id,
        meta,
        columns,
        dataFetcher,
        filterLabel: "Find a lane",
        noMatchLabel: "No such lane.",
        formatValue: (value) => `${value} loads`,
      }),
      "de-DE"
    );
    const filter = await screen.findByRole("searchbox", {
      name: "Find a lane",
    });
    expect(cells()[1]).toBe("1234.5 loads");
    fireEvent.change(filter, { target: { value: "nothing" } });
    expect(screen.getByText("No such lane.")).toBeTruthy();
  });
});

describe("a chart", () => {
  const series = [{ key: "north", label: "North" }] as const;

  it("has the Product's labels, and a table of numbers for the locale", async () => {
    await show(
      lineChartWidget({
        id,
        meta,
        series,
        dataFetcher: async () => ({
          categories: [{ label: "January", values: { north: 1234.5 } }],
        }),
      }),
      "de-DE"
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Afficher le tableau" })
    );
    const table = screen.getByRole("table");
    expect(
      within(table).getByRole("columnheader", { name: "Catégorie" })
    ).toBeTruthy();
    expect(cells()).toEqual(["1.234,5"]);
  });

  it("keeps the labels and format registered with it", async () => {
    await show(
      lineChartWidget({
        id,
        meta,
        series,
        showTableLabel: "Values",
        categoryLabel: "Month",
        formatValue: (value) => `${value} loads`,
        dataFetcher: async () => ({
          categories: [{ label: "January", values: { north: 5 } }],
        }),
      }),
      "de-DE"
    );
    fireEvent.click(await screen.findByRole("button", { name: "Values" }));
    expect(screen.getByRole("columnheader", { name: "Month" })).toBeTruthy();
    expect(cells()).toEqual(["5 loads"]);
  });

  it("does so as a DonutChart too", async () => {
    await show(
      donutChartWidget({
        id,
        meta,
        series,
        dataFetcher: async () => ({ values: { north: 1234.5 } }),
      }),
      "de-DE"
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Afficher le tableau" })
    );
    expect(cells()).toEqual(["1.234,5"]);
  });
});

describe("useLanguage", () => {
  it("gives a Product's own Widget the Dashboard's language", async () => {
    function Own() {
      const { messages, formatNumber } = useLanguage();
      return (
        <p>
          {messages.noData} {formatNumber(1234.5)}
        </p>
      );
    }
    await show(
      defineWidget({
        id,
        meta,
        defaultSize: { columns: 1, rows: 1 },
        dataFetcher: async () => "data",
        loadComponent: async () => Own,
      }),
      "de-DE"
    );
    expect(await screen.findByText("Aucune donnée. 1.234,5")).toBeTruthy();
  });
});
