# Getting started

[README](../README.md) · Guides: [Getting started](getting-started.md) · [Widgets](widgets.md) · [Base Widgets](base-widgets.md) · [Saving](saving.md) · [Roles, Templates and Tabs](roles-templates-and-tabs.md) · [Theming and language](theming-and-language.md)

The package is published to GitHub Packages, under the `@arun-orbitronai`
scope. Map the scope to that registry once, in the Product's `.npmrc`, with a
token that can read the owner's packages (in CI, a `GITHUB_TOKEN` or a
personal access token with `read:packages`):

```ini
@arun-orbitronai:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

Then install it, with Recharts only if the Product registers a chart Base
Widget:

```sh
npm install @arun-orbitronai/analytics-dashboard
npm install recharts # only for the chart Base Widgets
```

It needs React 19.2 or later (ADR 0007). Import `styles.css` once, register
the Product's Widgets, and render a `Dashboard` with an adapter and an answer
to which Widgets the User may see:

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

That is a whole Dashboard: the User adds `open-tasks` from the Catalog in Edit
mode, arranges it, and every change is saved to `localStorage`. From here:

- [Widgets](widgets.md): register the Product's own Widgets, and what the
  Frame around each one does.
- [Base Widgets](base-widgets.md): the StatCard, the DataTable and four charts,
  given only data and labels.
- [Saving](saving.md): store each User's Dashboard document on the Product's
  server.
- [Roles, Templates and Tabs](roles-templates-and-tabs.md): which Widgets a
  User may see, their starting Tabs, and binding the Tab to a router.
- [Theming and language](theming-and-language.md): the `--ad-*` tokens, dark
  mode, `messages` and `locale`.

## Entries

| Import                                            | What                                             |
| ------------------------------------------------- | ------------------------------------------------ |
| `@arun-orbitronai/analytics-dashboard`            | `Dashboard`, `defineWidget`, the adapters, types |
| `@arun-orbitronai/analytics-dashboard/widgets`    | Base Widget factories                            |
| `@arun-orbitronai/analytics-dashboard/styles.css` | The framework's styles                           |
| `@arun-orbitronai/analytics-dashboard/shadcn.css` | Opt-in: the tokens read shadcn/ui's variables    |

`styles.css` is one precompiled stylesheet. Its utilities carry the `ad:`
prefix and its reset applies only inside the framework root, so it neither
styles nor is broken by the Product's own CSS.
