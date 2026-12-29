# @arun-orbitronai/analytics-dashboard

## 0.1.0

### Minor Changes

- 30a0a50: The first release: `Dashboard`, `defineWidget`, the in-memory and
  localStorage adapters, the six Base Widgets in `./widgets`, `styles.css` and
  the opt-in `shadcn.css`, with a README, six guides and a checked TypeDoc
  reference.
- 4a95342: A Dashboard changed in another window or on another device is shown when its
  User comes back to the page, which calls the adapter's `load` again. The
  conflict dialog names the Tabs deleted and added elsewhere. `messages` gains
  `updatedElsewhere`, `tabDeletedElsewhere` and `tabAddedElsewhere`.
- 0432d95: A StatCard's data takes an optional `note`, shown under the figure, to say
  what the figure covers.
