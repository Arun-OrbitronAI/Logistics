# @arun-orbitronai/analytics-dashboard

A reusable analytics dashboard: each User arranges the Widgets a Product
registers onto their own Tabs. Needs React 19.2 or later, and Recharts 3.11
or later only for the chart Base Widgets.

```tsx
import {
  createLocalStorageAdapter,
  Dashboard,
  defineWidget,
} from "@arun-orbitronai/analytics-dashboard";
import "@arun-orbitronai/analytics-dashboard/styles.css";

const openTasks = defineWidget<{ count: number }>({
  id: "open-tasks",
  meta: { title: "Open tasks", description: "Tasks not yet done" },
  defaultSize: { columns: 1, rows: 1 },
  dataFetcher: ({ signal }) =>
    fetch("/api/open-tasks", { signal }).then((response) => response.json()),
  isEmpty: (data) => data.count === 0,
  pollingIntervalMs: 30_000,
  loadComponent: () =>
    import("./open-tasks").then((module) => module.OpenTasks),
});

const adapter = createLocalStorageAdapter("analytics-dashboard");

export function AnalyticsPage() {
  return (
    <Dashboard
      widgets={[openTasks]}
      adapter={adapter}
      canAccessWidget={(widgetId) => widgetId === "open-tasks"}
    />
  );
}
```

`defineWidget` throws on an ID that is not lowercase letters, digits and
single hyphens, or a polling interval under 5000 ms or over 2147483647 ms (the
longest a timer waits); the `Dashboard` throws on
two Widgets with one ID. A Widget's component receives only `{ data }`: the
Frame around it draws the loading, empty, error (with _Retry_) and stale
states, when it last refreshed, and the refresh control (ADR 0010). Its
`dataFetcher` gets `{ signal, widgetId, placementId }`, and runs on mount, on
refresh and on the polling interval. A failed fetch, a failed component load
and a component that throws while it renders each show the error state in
their own Placement only.

The Layout packs the shown Tab's Placements in order with CSS Grid, at 4, 3,
2 or 1 columns by the width the Dashboard has (container queries, not the
window's width). A Placement loads its Widget and data only once it comes
within half a viewport of the screen, and stays loaded after. It polls only
while it is on screen and the page is visible; when either returns, a poll
that fell due meanwhile runs at once. A Tab not shown unmounts, and shows its
last data at once when it is shown again.

The tab bar shows each Tab, and choosing one makes it the document's active
Tab. Choosing a Tab is not an edit: it is saved with a Dashboard that has been
saved, and a Dashboard never saved stays unsaved until its first edit.

The Product decides which Widgets the User may see with `canAccessWidget`, a
sync function from a Widget's ID to `true` or `false`: the framework never
sees Roles (ADR 0009). It is asked on every render, so pass a new function when
access changes. The Catalog lists only the Widgets it permits. A Placement of
a Widget it does not permit is hidden and the Layout closes the gap, but the
Placement stays in the Dashboard document, and comes back where it was when
access returns.

To start each User from the Templates of their Roles, pass `loadTemplates`:
an async function answering the User's Templates, already resolved, in
order. Each `Template` is `{ id, revision, name, placements }`, a Placement
being `{ widgetId, size }`. It is read once, with the document (a failure
shows the load error and its _Retry_). A first-time User gets one Tab per
Template, rebuilt from the current Templates on every load and saved only
with their first edit. A Template Tab follows its Template until the User
edits it (ADR 0009): when the Template's `revision` changes it is rebuilt in
place, and when the Template leaves the list it goes. Once edited, the Tab is
the User's. A new Template is appended as a Tab, unless the User deleted its
Tab before. A Template update is not saved on its own: it is saved with
the User's next save, an edit or, once the Dashboard is saved, a Tab chosen.

To bind the Tab to a router, pass `activeTabId` and `onActiveTabChange`
together. `activeTabId` then decides the Tab shown, in place of the document's
active one. `onActiveTabChange` is called with a Tab's id when the User chooses
it, adds it, or deletes the Tab shown before it; answer by passing that id back
as `activeTabId`. With `activeTabId` alone the tab bar cannot change the Tab.

_Customize_ enters Edit mode and _Done_ leaves it. In Edit mode the User
opens the Catalog with _Add widgets_, picks any number of Widgets and adds them,
at their default size, to the Tab chosen in _Add to_: the same Widget may go on
several Tabs. They also remove a Placement, and add, rename and delete Tabs.
_Delete tab_ asks first, because the Tab's Placements go with it, and the last
Tab cannot be deleted. Each change is saved like any other edit. A read-only
document has no Edit mode.

Each Placement's _Move_ menu moves it earlier, later, first or last among the
Placements the User sees, or to the end of another Tab, which is then shown.
_Copy to tab_, offered when there is another Tab, adds a new Placement of the
same Widget at the end of that Tab. The shown Tab's _Move tab_ menu moves it
earlier, later, first or last on the tab bar. After each, focus returns to the
moved Placement, or to the Tab's button, and a polite live region says what
happened. When the Product keeps another Tab shown, focus goes to the shown
Tab's heading.

In Edit mode each Placement, and each Tab on the tab bar, also has a drag
handle, _Drag_ and its title. Dragging it with a pointer moves the Placement
among those the User sees, whatever their sizes, or the Tab along the tab
bar; a Placement the User may not see keeps its place. The keyboard drags too,
best-effort: Space picks it up, the arrow keys move it, Space drops it and
Escape puts it back. The Move menus stay the accessible way to rearrange. A
drop is saved like any other edit, and the live region says where it went.
Drag and drop is [dnd-kit](https://dndkit.com) 0.5.4, bundled into the
package in a chunk loaded only when the User enters Edit mode: a Product does
not install it, and a Dashboard only looked at never loads it.

## Base Widgets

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

| Factory           | Data                                           | Default size                     | Empty when        |
| ----------------- | ---------------------------------------------- | -------------------------------- | ----------------- |
| `statCardWidget`  | `{ value: number \| null; previous?: number }` | `STAT_CARD_DEFAULT_SIZE`, 1 × 1  | `value` is null   |
| `dataTableWidget` | `{ rows: Record<key, string \| number>[] }`    | `DATA_TABLE_DEFAULT_SIZE`, 2 × 2 | there are no rows |

A StatCard shows its figure and, given `previous`, the change from it,
followed by `comparisonLabel`. A DataTable's `formatValue` is told the
column's key; text cells show as they are. Its User sorts by any column
(ascending, then descending; numbers by value, before any text) and narrows
the rows with one text filter that matches any shown cell, whatever its case.
Every row shows: there is no pagination. `filterLabel` and `noMatchLabel` replace its two strings (by default, those
of `messages`). A
Product's own `isEmpty` replaces either default.

### Charts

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

`styles.css` is one precompiled stylesheet. Its utilities carry the `ad:`
prefix and its reset applies only inside the framework root, so it neither
styles nor is broken by the Product's own CSS.

## Language

The framework's own text is in English. Pass `messages` to give any of it in
the Product's language: an object of type `Messages`, whose keys are each a
string, or a function of what the text names (`confirmDeleteTab`, `newTabName`,
`refresh`, `remove`, `updated`), so a translation puts that where its language
does. A key not given stays English. The Base Widgets' default labels are in
`messages` too (`showTable`, `category`, `filterRows`, `noRowsMatch`); a label
given to a Base Widget when it is registered wins. A Widget's title and
description, and the labels of its columns and Series, are the Product's.

```tsx
import type { Messages } from "@arun-orbitronai/analytics-dashboard";

const french: Partial<Messages> = {
  customize: "Personnaliser",
  newTabName: (count) => `Onglet ${count}`,
  updated: (time) => `Mis à jour à ${time}`,
};

<Dashboard
  widgets={widgets}
  adapter={adapter}
  messages={french}
  locale="fr-FR"
/>;
```

`locale`, a BCP 47 language tag, is set as the framework root's `lang`. It
formats when each Placement last refreshed and every number a Base Widget
shows without a `formatValue`, and orders a DataTable's text. Without it the
root takes the page's language, and times and numbers the runtime's format.

A Product's own Widget reads the same language with `useLanguage()`, in its
component: `messages`, `formatNumber`, `formatTime` and `compareText`.

## Saving

The `Dashboard` loads the User's Dashboard document through its `adapter`
when it mounts, and saves it back once the User pauses editing for a second
(ADR 0008). A `PersistenceAdapter` has two methods:

```ts
type PersistenceAdapter = {
  load(): Promise<{ document: unknown; revision: string } | null>;
  save(
    document: DashboardDocument,
    expectedRevision: string | null
  ): Promise<{ revision: string }>;
};
```

`load` resolves to `null` when the User has never saved; the Dashboard then
starts with one Tab and saves it only once the User edits it. A document a
newer release saved opens read-only, with a notice: its Tabs and Placements
show, no edit is accepted and nothing is saved over it. The Revision is
an opaque string the adapter makes. `save` writes only if the stored Revision
is still `expectedRevision` (`null`: nothing stored), and otherwise throws
`new StaleRevisionError({ document, revision })` with what is stored now, or
`new StaleRevisionError(null)` when nothing is stored but a Revision was
expected; the User then chooses _Use the saved Dashboard_ or _Keep mine_
(only _Keep mine_ when nothing can be shown). Any other failure
is retried, waiting one second and then twice as long each time, up to 30,
for as long as the page is open; the status line offers _Retry now_ meanwhile.
While an edit is not saved, the browser warns before the page goes.

`createMemoryAdapter(document?)` keeps the document in memory, for
prototypes and tests. `createLocalStorageAdapter(key, storage?)` keeps it in
`localStorage` under `key`; a value there it did not write loads as a
document no release reads, so the Dashboard is not loaded and a save over it
waits for _Keep mine_. A Product replaces either with its own adapter to
store each User's document on its server.

## Theming

The framework is themed only in CSS, through its own `--ad-*` tokens
(ADR 0011). Set any of them on the framework's root or on any ancestor:

```css
:root {
  --ad-primary: oklch(0.45 0.2 260);
}
.dark {
  --ad-primary: oklch(0.8 0.12 260);
}
```

| Tokens                                                                 | What                               |
| ---------------------------------------------------------------------- | ---------------------------------- |
| `--ad-background`, `--ad-foreground`                                   | The Dashboard's surface and text   |
| `--ad-card`, `--ad-card-foreground`                                    | A Frame                            |
| `--ad-popover`, `--ad-popover-foreground`                              | Menus, dialogs and popovers        |
| `--ad-primary`, `--ad-secondary`, `--ad-accent` and each `-foreground` | Controls                           |
| `--ad-muted`, `--ad-muted-foreground`                                  | Quiet surfaces and secondary text  |
| `--ad-destructive`                                                     | Errors                             |
| `--ad-border`, `--ad-input`, `--ad-ring`                               | Borders, inputs and the focus ring |
| `--ad-chart-1` to `--ad-chart-5`                                       | Chart series, in order             |
| `--ad-radius`, `--ad-font-sans`                                        | Corner radius and the font         |

The defaults, light on `:root` and dark on `.dark`, have zero specificity, so
any rule of the Product's wins. Dark mode follows a `.dark` class on an
ancestor and nothing else; a Product that overrides a colour token writes its
dark value too. The defaults meet WCAG AA: 4.5:1 for text, 3:1 for the focus
ring and each chart series, on the background and on a Frame.

A shadcn/ui Product can instead import the opt-in mapping after
`styles.css`; each `--ad-x` then reads the Product's own `--x`:

```ts
import "@arun-orbitronai/analytics-dashboard/styles.css";
import "@arun-orbitronai/analytics-dashboard/shadcn.css";
```

## Entries

| Import                                            | What                                             |
| ------------------------------------------------- | ------------------------------------------------ |
| `@arun-orbitronai/analytics-dashboard`            | `Dashboard`, `defineWidget`, the adapters, types |
| `@arun-orbitronai/analytics-dashboard/widgets`    | Base Widget factories                            |
| `@arun-orbitronai/analytics-dashboard/styles.css` | The framework's styles                           |
| `@arun-orbitronai/analytics-dashboard/shadcn.css` | Opt-in: the tokens read shadcn/ui's variables    |

## Working on the package

| Task    | Command (from the repository root)                    |
| ------- | ----------------------------------------------------- |
| Build   | `npm run build:package` (tsdown, then Tailwind's CLI) |
| Budgets | `npm run check:package` (build, `size-limit`, pack)   |
| Tests   | `npm run test`                                        |

The `source` export condition points the reference host and the tests at
`src/`. `prepack` strips it, so a packed copy points only at `dist/`;
`scripts/check-pack.js` packs the package and checks that.
