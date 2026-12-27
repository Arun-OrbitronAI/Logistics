# @arun-orbitronai/analytics-dashboard

A reusable analytics dashboard: each User arranges the Widgets a Product
registers onto their own Tabs. Needs React 19.2 or later.

```tsx
import {
  Dashboard,
  type DashboardDocument,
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

export function AnalyticsPage({ document }: { document: DashboardDocument }) {
  return <Dashboard widgets={[openTasks]} document={document} />;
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
that fell due meanwhile runs at once. Pass `activeTabId` to show a Tab other
than the document's active one: a Tab not shown unmounts, and shows its last
data at once when it is shown again.

`styles.css` is one precompiled stylesheet. Its utilities carry the `ad:`
prefix and its reset applies only inside the framework root, so it neither
styles nor is broken by the Product's own CSS.

## Entries

| Import                                            | What                                              |
| ------------------------------------------------- | ------------------------------------------------- |
| `@arun-orbitronai/analytics-dashboard`            | `Dashboard`, `defineWidget`, the document's types |
| `@arun-orbitronai/analytics-dashboard/widgets`    | Base Widget factories                             |
| `@arun-orbitronai/analytics-dashboard/styles.css` | The framework's styles                            |

## Working on the package

| Task    | Command (from the repository root)                    |
| ------- | ----------------------------------------------------- |
| Build   | `npm run build:package` (tsdown, then Tailwind's CLI) |
| Budgets | `npm run check:package` (build, `size-limit`, pack)   |
| Tests   | `npm run test`                                        |

The `source` export condition points the reference host and the tests at
`src/`. `prepack` strips it, so a packed copy points only at `dist/`;
`scripts/check-pack.js` packs the package and checks that.
