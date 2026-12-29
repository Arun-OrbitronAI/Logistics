# Base Widgets

[README](../README.md) · Guides: [Getting started](getting-started.md) · [Widgets](widgets.md) · [Base Widgets](base-widgets.md) · [Saving](saving.md) · [Roles, Templates and Tabs](roles-templates-and-tabs.md) · [Theming and language](theming-and-language.md)

`./widgets` has ready-made Widgets. Each factory takes what `defineWidget`
takes except `loadComponent`, which it supplies; `defaultSize` is optional.
Each takes one `formatValue`, which formats every number it shows (by default,
as the Dashboard's `locale` writes it).

```tsx
import {
  dataTableWidget,
  statCardWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";

const revenue = statCardWidget({
  id: "revenue",
  meta: { title: "Revenue", description: "Revenue this month" },
  formatValue: (value) => `USD ${value.toLocaleString()}`,
  comparisonLabel: "on last month",
  dataFetcher: async () => ({ value: 1500, previous: 1200 }),
});

const lanes = dataTableWidget<"lane" | "loads">({
  id: "lanes",
  meta: { title: "Lanes", description: "Loads by lane" },
  columns: [
    { key: "lane", label: "Lane" },
    { key: "loads", label: "Loads" },
  ],
  formatValue: (value, key) =>
    key === "loads" ? `${value} loads` : `${value}`,
  dataFetcher: async () => ({ rows: [{ lane: "North", loads: 1200 }] }),
});
```

| Factory           | Data                                                          | Default size                     | Empty when        |
| ----------------- | ------------------------------------------------------------- | -------------------------------- | ----------------- |
| `statCardWidget`  | `{ value: number \| null; previous?: number; note?: string }` | `STAT_CARD_DEFAULT_SIZE`, 1 × 1  | `value` is null   |
| `dataTableWidget` | `{ rows: Record<key, string \| number>[] }`                   | `DATA_TABLE_DEFAULT_SIZE`, 2 × 2 | there are no rows |

A StatCard shows its figure and, given `previous`, the change from it,
followed by `comparisonLabel`. Given `note`, it says under them what the
figure covers, such as "Your tasks". A DataTable's `formatValue` is told the
column's key; text cells show as they are. Its User sorts by any column
(ascending, then descending; numbers by value, before any text) and narrows
the rows with one text filter that matches any shown cell, whatever its case.
Every row shows: there is no pagination. `filterLabel` and `noMatchLabel`
replace its two strings (by default, those of `messages`). A Product's own
`isEmpty` replaces either default.

## Charts

`lineChartWidget`, `barChartWidget`, `areaChartWidget` (stacked) and
`donutChartWidget` draw with [Recharts](https://recharts.org) `^3.11`, an
optional peer dependency: a Product that registers a chart installs it
(`npm install recharts`), and one that does not never loads it. Each chart's
code, and Recharts with it, loads only when a Placement of that chart first
loads its component.

```tsx
import {
  donutChartWidget,
  lineChartWidget,
} from "@arun-orbitronai/analytics-dashboard/widgets";

const loads = lineChartWidget<"delivered" | "late">({
  id: "loads",
  meta: { title: "Loads", description: "Loads by month" },
  series: [
    { key: "delivered", label: "Delivered" },
    { key: "late", label: "Late" },
  ],
  categoryLabel: "Month",
  dataFetcher: async () => ({
    categories: [{ label: "January", values: { delivered: 120, late: 4 } }],
  }),
});

const fleet = donutChartWidget<"moving" | "idle">({
  id: "fleet",
  meta: { title: "Fleet", description: "Trucks by state" },
  series: [
    { key: "moving", label: "Moving" },
    { key: "idle", label: "Idle" },
  ],
  dataFetcher: async () => ({ values: { moving: 31, idle: 6 } }),
});
```

| Factory                                                | Data                                                               | Default size                         | Empty when                    |
| ------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------ | ----------------------------- |
| `lineChartWidget`, `barChartWidget`, `areaChartWidget` | `{ categories: { label: string; values: Record<key, number> }[] }` | `CATEGORY_CHART_DEFAULT_SIZE`, 2 × 2 | there are no categories       |
| `donutChartWidget`                                     | `{ values: Record<key, number> }`                                  | `DONUT_CHART_DEFAULT_SIZE`, 1 × 2    | no Series has a value above 0 |

Each chart takes its Series at registration: one to five (`MAX_SERIES`), each
a `key` into the data and a `label`, with no two keys alike; any other count
throws. The first Series is drawn in `--ad-chart-1`, the second in
`--ad-chart-2`, and so on, and the legend lists them in that order. A bar
chart puts each category's bars side by side; an area chart stacks each Series
on the ones before it. `formatValue` formats the axis, the tooltip and the
table.

Every chart is an image (`role="img"`) labelled with the Widget's title, and
has a _Show table_ toggle (`aria-pressed`) that shows its values as a table
instead: a row per category under `categoryLabel` (by default "Category") and
a column per Series, or for a donut one row with a column per Series.
`showTableLabel` replaces the toggle's label. No Recharts type is part of the
package's interface.
