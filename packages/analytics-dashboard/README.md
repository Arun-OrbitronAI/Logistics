# @arun-orbitronai/analytics-dashboard

A reusable analytics dashboard: each User arranges the Widgets a Product
registers onto their own Tabs. Needs React 19.2 or later, and Recharts 3.11
or later only for the chart Base Widgets. Published to GitHub Packages:
[Getting started](docs/getting-started.md) says how to install it.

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

The Product supplies the Widgets, which of them the User may see, and where
each User's Dashboard document is stored. The framework draws everything
around a Widget's body: the Frame's loading, empty, error and stale states,
refresh and polling, the Layout, Edit mode, the Catalog, the Move menus, drag
and drop, autosave, the theme and its own text.

## Guides

1. [Getting started](docs/getting-started.md): install, a first Dashboard,
   the package's entries.
2. [Widgets](docs/widgets.md): `defineWidget`, the Frame, data, polling and
   the Layout.
3. [Base Widgets](docs/base-widgets.md): the StatCard, the DataTable, and
   the LineChart, BarChart, AreaChart and DonutChart.
4. [Saving](docs/saving.md): the `PersistenceAdapter`, the shipped adapters,
   conflicts, and a server adapter.
5. [Roles, Templates and Tabs](docs/roles-templates-and-tabs.md):
   `canAccessWidget`, `loadTemplates`, binding the Tab to a router, and Edit
   mode.
6. [Theming and language](docs/theming-and-language.md): the `--ad-*`
   tokens, dark mode, `shadcn.css`, `messages` and `locale`.

An ADR named in a guide is in the repository's
[`docs/adr/`](https://github.com/Arun-OrbitronAI/Logistics/tree/main/docs/adr).

## Reference

Every export is documented where it is declared, so an editor shows it on
hover. `npm run docs` writes the TypeDoc reference of both entries to
`packages/analytics-dashboard/reference/`; `npm run check` fails when an
export has no documentation or a type it names is not exported.

## Releases and upgrading

Versions follow semver, and stay `0.x` until the reference host and one
Product run the package: while `0.x`, a minor version may break, and a patch
does not. Any change to the saved Dashboard document's shape is a breaking
change. [CHANGELOG.md](CHANGELOG.md) lists every release, and each has a
GitHub Release, tagged `@arun-orbitronai/analytics-dashboard@<version>`.

## Working on the package

| Task    | Command (from the repository root)                    |
| ------- | ----------------------------------------------------- |
| Build   | `npm run build:package` (tsdown, then Tailwind's CLI) |
| Budgets | `npm run check:package` (build, `size-limit`, pack)   |
| Tests   | `npm run test`                                        |
| Docs    | `npm run docs` (the TypeDoc reference, checked)       |

The `source` export condition points the reference host and the tests at
`src/`. `prepack` strips it, so a packed copy points only at `dist/`;
`scripts/check-pack.js` packs the package and checks that.

A change a Product would notice adds a changeset (`npm run changeset`) in its
pull request; the repository's [releasing guide](https://github.com/Arun-OrbitronAI/Logistics/blob/main/docs/agents/releasing.md)
says how a release goes out.
