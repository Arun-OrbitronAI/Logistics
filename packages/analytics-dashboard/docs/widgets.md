# Widgets

[README](../README.md) · Guides: [Getting started](getting-started.md) · [Widgets](widgets.md) · [Base Widgets](base-widgets.md) · [Saving](saving.md) · [Roles, Templates and Tabs](roles-templates-and-tabs.md) · [Theming and language](theming-and-language.md)

A Widget is the only way to extend the framework (ADR 0006): a Product
registers each with `defineWidget<TData>`, giving its permanent ID, its
`meta` (title and description, already in the User's language), a
`dataFetcher`, an optional `isEmpty`, a `defaultSize`, an optional
`pollingIntervalMs` and a `loadComponent`, and passes them all to the
`Dashboard` as `widgets`. The component receives only `{ data }`:

```tsx
import type { WidgetProps } from "@arun-orbitronai/analytics-dashboard";

export function OpenTasks({ data }: WidgetProps<{ count: number }>) {
  return <p>{data.count} open</p>;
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

## The Layout

The Layout packs the shown Tab's Placements in order with CSS Grid, at 4, 3,
2 or 1 columns by the width the Dashboard has (container queries, not the
window's width). A Placement loads its Widget and data only once it comes
within half a viewport of the screen, and stays loaded after. It polls only
while it is on screen and the page is visible; when either returns, a poll
that fell due meanwhile runs at once. A Tab not shown unmounts, and shows its
last data at once when it is shown again.

## A Widget in the User's language

A Product's own Widget reads the Dashboard's language with `useLanguage()`,
in its component: `messages`, `formatNumber`, `formatTime` and
`compareText`. See [Theming and language](theming-and-language.md).

```tsx
import {
  useLanguage,
  type WidgetProps,
} from "@arun-orbitronai/analytics-dashboard";

export function Revenue({ data }: WidgetProps<{ value: number }>) {
  const { formatNumber } = useLanguage();
  return <p>{formatNumber(data.value)}</p>;
}
```
