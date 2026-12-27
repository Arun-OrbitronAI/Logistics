# @arun-orbitronai/analytics-dashboard

A reusable analytics dashboard: each User arranges the Widgets a Product
registers onto their own Tabs. Needs React 19.2 or later.

```tsx
import { Dashboard } from "@arun-orbitronai/analytics-dashboard";
import "@arun-orbitronai/analytics-dashboard/styles.css";

export function AnalyticsPage() {
  return <Dashboard />;
}
```

`styles.css` is one precompiled stylesheet. Its utilities carry the `ad:`
prefix and its reset applies only inside the framework root, so it neither
styles nor is broken by the Product's own CSS.

## Entries

| Import                                            | What                   |
| ------------------------------------------------- | ---------------------- |
| `@arun-orbitronai/analytics-dashboard`            | `Dashboard`            |
| `@arun-orbitronai/analytics-dashboard/widgets`    | Base Widget factories  |
| `@arun-orbitronai/analytics-dashboard/styles.css` | The framework's styles |

## Working on the package

| Task    | Command (from the repository root)                    |
| ------- | ----------------------------------------------------- |
| Build   | `npm run build:package` (tsdown, then Tailwind's CLI) |
| Budgets | `npm run check:package` (build, `size-limit`, pack)   |
| Tests   | `npm run test`                                        |

The `source` export condition points the reference host and the tests at
`src/`. `prepack` strips it, so a packed copy points only at `dist/`;
`scripts/check-pack.js` packs the package and checks that.
