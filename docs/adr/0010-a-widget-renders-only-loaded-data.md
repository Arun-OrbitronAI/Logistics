# A Widget renders only loaded data; the frame owns every other state

A Widget's component receives one prop, `data`, and is rendered only once its
`dataFetcher` has succeeded. The frame around each Placement draws everything
else: the skeleton before the first data, the error state with _Retry_, the
empty state (when the Widget's optional `isEmpty` says so), the activity of a
refresh, the refresh control and the sync status. After a failed refresh the
Widget keeps showing the last data it had, and the frame marks the error. This
amends PRD §8, whose `WidgetProps` also passed `isLoading`, `error` and
`onRefresh` to the Widget. It follows from ADR 0006: one decided interface
gives every Product the same states, and the same accessibility.

## Considered Options

- **PRD §8 as written: the Widget draws its own loading, error and empty
  states.** More freedom for each Widget, but every Widget re-implements the
  same states, and each one can get them wrong in its own way.
- **Pass `onRefresh` so a Widget can refresh itself.** Not needed by read-only
  cards. Adding an optional prop later breaks no Product, but removing one
  would.

## Consequences

A Widget's code may load lazily (`loadComponent`) in parallel with its data,
because nothing of the Widget is on screen until both have arrived.
