# Data fetching and refresh for Widgets

Research for issue #4, as of 2026-12-26. It answers: how should the framework
fetch, refresh and isolate each Placement's data (PRD FR-17 to FR-19, NFR-2,
NFR-5), and should `@tanstack/react-query` stay a peer dependency?

Fixed inputs: the PRD's contracts stay (the Widget registration in PRD §8);
the host runs React 19.2, React Router 8.3 and Vite 7; each Widget registers
its own `dataFetcher`, with no backend assumption; caching Widget data across
reloads is not a requirement; polling only, no push.

## Recommendation

**Drop `@tanstack/react-query` from the peer dependencies. The framework owns a
small internal hook (call it `usePlacementData`) that runs a Placement's
`dataFetcher` and owns its state, with no data-fetching dependency at all.**
It fetches when the Placement mounts, refetches when the frame's refresh
control is used, polls at the Widget's `refreshInterval`, pauses while the
document is hidden, aborts on unmount or when a newer fetch starts, and
records `lastRefreshedAt` for the sync status. Fetch errors go into that
Placement's state, never thrown, so a failing Placement shows its own error
state and the Tab carries on. A per-Placement error boundary catches render
errors in the Widget component.

No TanStack (or SWR) type appears in the Widget contract, so if caching ever
comes into scope, `@tanstack/query-core` can replace the hook's internals
without changing what a Product writes.

React 19's `use` and Suspense do not change the answer (see below).

## What the requirements need

| Requirement                                           | What the framework must do                                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| FR-17: data refreshes on page load                    | Run `dataFetcher` when the Placement mounts. With no cache, every mount is a fetch.             |
| FR-18: a manual refresh control                       | A `refresh()` that cancels any fetch in flight and starts a new one.                            |
| FR-19: polling per Widget, default from registration  | A timer at `refreshInterval` ms; `0` or absent means off (PRD §8).                              |
| FR-19: sync status shows last refreshed               | A `lastRefreshedAt` time per Placement, and "refreshing" distinct from "loading".               |
| NFR-2: slow or failing Placement never blocks the Tab | State per Placement; no shared promise, no Tab-level Suspense; an error boundary per Placement. |
| NFR-5: no backend dependency                          | The framework only calls the function a Widget registers.                                       |

Everything a data-fetching library is mainly for (a shared cache, request
dedupe across components, stale-while-revalidate, garbage collection,
persistence, mutations) sits outside this list, because caching is out of
scope and Widgets do not mutate.

## Option 1: TanStack Query as a peer (the PRD's pick)

### Current state

- `@tanstack/react-query` latest is **5.108.10**, published 2026-12-25; its
  peer range is `react: ^18 || ^19`, and it depends on
  `@tanstack/query-core` at the same version. The registry holds no 6.x
  release or prerelease of `@tanstack/react-query`; v5.0.0 shipped
  2023-10-17. Source: https://registry.npmjs.org/@tanstack/react-query
- It is very widely used: 93,511,594 downloads in the week 2026-12-19 to
  2026-12-25. Source:
  https://api.npmjs.org/downloads/point/last-week/@tanstack/react-query
- Note that the Vue and Svelte adapters are on their own 6.x line (for example
  `@tanstack/vue-query-devtools@6.4.13` in the same 2026-12-25 release); the
  React adapter is still on 5. Source:
  https://github.com/TanStack/query/releases
- v5 requires React 18.0 or later. Source:
  https://tanstack.com/query/latest/docs/framework/react/guides/migrating-to-v5

### What it gives for these requirements

- `refetchInterval` (`number | false | function`): "If set to a number, the
  query will continuously refetch at this frequency in milliseconds."
  `refetchIntervalInBackground` defaults to `false`. `refetch` is "A function
  to manually refetch the query." `dataUpdatedAt` is "The timestamp for when
  the query most recently returned the `status` as `"success"`", and
  `isFetching` is true during background refetches too. Source:
  https://tanstack.com/query/latest/docs/framework/react/reference/useQuery
- In source, the interval timer only fetches when
  `this.options.refetchIntervalInBackground || focusManager.isFocused()`,
  and a manual `refetch` defaults to `cancelRefetch: true`, cancelling the
  fetch in flight. Source:
  https://github.com/TanStack/query/blob/main/packages/query-core/src/queryObserver.ts
- "TanStack Query provides each query function with an AbortSignal
  instance." Source:
  https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation
- Errors stay in state by default: `throwOnError` defaults to `false`.
  Source: https://tanstack.com/query/latest/docs/framework/react/reference/useQuery

### Defaults that would need overriding

The important defaults are built around a cache: data is stale immediately,
stale queries refetch on mount, window focus and reconnect, inactive queries
are garbage-collected after 5 minutes, and failures are "silently retried 3
times, with exponential backoff delay" before the UI sees an error. Source:
https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults

For a dashboard, three silent retries mean a failing Placement keeps its
spinner for several seconds before showing an error, and focus refetch fires
extra requests on top of polling. The framework would set `retry`,
`refetchOnWindowFocus` and `gcTime` itself, so it uses the library mainly for
its interval timer and abort handling.

### Size

Bundled with esbuild (minified, React external), the hooks the framework
would use (`QueryClient`, `QueryClientProvider`, `useQuery`,
`useQueryClient`) come to **33,457 bytes, 10,061 gzipped**. Of that,
`@tanstack/query-core` alone is 31,255 bytes, 9,250 gzipped. Measured locally
on 2026-12-26 against 5.108.10; method: `esbuild --bundle --minify
--format=esm --external:react`, then `gzip -9`.

## What a Product with its own QueryClient experiences

This is where a peer dependency costs the most.

**One shared context.** The context is a module-level
`React.createContext`, and `useQueryClient` throws `"No QueryClient set, use
QueryClientProvider to set one"` when no provider is found. Source:
https://github.com/TanStack/query/blob/main/packages/react-query/src/QueryClientProvider.tsx

That leaves three designs, each with a cost:

1. **The framework uses the Product's client from context.** Every Product
   must mount a `QueryClientProvider` above `DashboardProvider`. The
   Product's `defaultOptions` (its `retry`, `staleTime`,
   `refetchOnWindowFocus`, `throwOnError`) then silently change how Widgets
   refresh, so two Products get different refresh behaviour from the same
   framework. A Product's `queryClient.clear()` or broad
   `invalidateQueries()` also hits Widget data, and query keys must be
   namespaced to avoid collisions. The upside: Widget queries show in the
   Product's devtools.
2. **The framework renders its own `QueryClientProvider`.** Nested providers
   shadow the outer one, so any Widget component that calls the Product's
   own `useQuery` hooks would silently get the framework's client instead of
   the Product's.
3. **The framework keeps a private client and passes it explicitly.** v5
   removed the `context` prop "in favor of custom `queryClient` instance":
   every hook takes an optional `queryClient` argument, and "Otherwise, the
   one from the nearest context will be used." Sources:
   https://tanstack.com/query/latest/docs/framework/react/guides/migrating-to-v5,
   https://tanstack.com/query/latest/docs/framework/react/reference/useQuery.
   This isolates cleanly. But `QueryClientProvider` is also what calls
   `client.mount()`, which subscribes the client to focus and online events
   (source as above), so the framework must call `mount()` and `unmount()`
   itself.

**Version conflicts.** "As of npm v7, peerDependencies are installed by
default", and a conflicting requirement "may cause an error if the tree
cannot be resolved correctly". Source:
https://docs.npmjs.com/cli/v11/configuring-npm/package-json#peerdependencies

So a Product still on TanStack Query v4, or on a future v6, cannot install
the framework without `--legacy-peer-deps`. And a React Query major forces a
framework major, whether or not the framework's own behaviour changed. If the
package is instead a regular (bundled) dependency, npm installs a second copy
next to the Product's. With design 3 that works, since the copies never share
context, but the Product ships about 10 KB gzipped twice.

**Summary.** Design 3 with a regular dependency is the only TanStack setup
that leaves a Product's own QueryClient untouched. Once there, the framework
uses no TanStack feature that its requirements need and a 50-line hook cannot
provide.

## Option 2: SWR

- `swr` latest is **2.5.1** (2026-08-12), peer
  `react: ^16.11.0 || ^17.0.0 || ^18.0.0 || ^19.0.0`, dependencies `dequal`
  and `use-sync-external-store`. Source: https://registry.npmjs.org/swr
- `refreshInterval` ("If set to a number, polling interval in
  milliseconds"), `refreshWhenHidden` (default false), `revalidateOnFocus`
  (default true), `dedupingInterval` (default 2000), and the returns `data`,
  `error`, `isLoading`, `isValidating`, `mutate`. The API page documents no
  last-updated timestamp and no AbortSignal for the fetcher. Source:
  https://swr.vercel.app/docs/api
- Measured as above, `useSWR` plus `SWRConfig` come to 13,934 bytes, 6,395
  gzipped.
- It has the same Product problem, worse: "By default, SWR uses a global
  cache to store and share data across all components", and when nested,
  "SWR hooks will use the upper-level cache provider". Source:
  https://swr.vercel.app/docs/advanced/cache. Also "`SWRConfig` merges the
  configuration from the parent context". Source:
  https://swr.vercel.app/docs/global-configuration. A Product's own
  `SWRConfig` would leak its fetcher, intervals and error handlers into
  Widgets.

SWR is lighter than TanStack Query, but it lacks two things the requirements
need (a timestamp and abort), and it is harder to isolate. Rejected.

## Option 3: a framework-owned hook (recommended)

A sketch that covers every requirement (fetch on mount, `refresh`,
interval polling paused while hidden, catch-up on return, abort on unmount or
on a newer fetch, `lastRefreshedAt`, `isLoading` vs `isRefreshing`, errors
kept in state) bundles to **1,074 bytes, 548 gzipped** with the same method.
That is under a twentieth of `@tanstack/react-query`. It uses only
`useState`, `useRef`, `useEffect`, `useCallback`, `AbortController` and
`visibilitychange`. Everything it uses is in React 18, so it fits whatever
React range #5 settles. It avoids `useEffectEvent`, which arrived in React
19.2. Source: https://react.dev/blog/2025/10/01/react-19-2

What the hook must get right, each of which TanStack handles today:

- **Races**: abort the previous `AbortController` before each fetch, and drop
  any result whose signal was aborted, so a slow old response never
  overwrites a newer one.
- **StrictMode** double-mounting: the effect cleanup aborts, so the second
  mount's fetch wins.
- **Hidden documents**: TanStack and SWR both pause polling while the page is
  hidden by default (`refetchIntervalInBackground: false`,
  `refreshWhenHidden: false`; sources above). Copy that. When the page
  becomes visible and a full interval has passed, refresh at once.
- **Stale data on error**: after a successful load, a failed refresh keeps
  the last data on screen and reports the error through the sync status.
- **Retry**: none automatic. The next poll tick is the retry, and the
  refresh control is always there. A Widget that wants backoff can build it
  into its own `dataFetcher`.
- **Clock**: take `now()` from the framework's clock so `lastRefreshedAt` and
  the catch-up rule can be tested with a fake clock. The repo's modules
  already take the clock from `services.server.ts`.

This is a small, closed piece of logic that the repo's test and mutation
setup (`npm run test:mutation`) can cover completely. Owning it means no
Product's defaults, provider or library version can change how Widgets
refresh.

## Does React 19's `use` and Suspense change the answer?

No, for four reasons.

1. **`use` needs a cache, which is out of scope.** "Promises passed to `use`
   must be cached so the same Promise instance is reused across
   re-renders"; a Promise created in render makes "React display the
   Suspense fallback on every re-render". The page suggests a cache, a
   Suspense-enabled framework or a Server Component. Source:
   https://react.dev/reference/react/use. Suspense-driven Widgets mean
   building that promise cache, or bringing in a library that is one.
2. **Polling would flash fallbacks.** "If Suspense was displaying content for
   the tree, but then it suspended again, the `fallback` will be shown again
   unless the update causing it was caused by `startTransition` or
   `useDeferredValue`." Source: https://react.dev/reference/react/Suspense.
   Every poll would have to be a transition, and a background refresh should
   never swap a chart for a skeleton.
3. **Reveals are throttled and batched.** "React reveals suspended content at
   most once every 300ms, measured from the last reveal." Source:
   https://react.dev/reference/react/Suspense. Placements stay independent
   with plain state; with Suspense, the timing of when each one appears
   becomes React's.
4. **The contract is already non-Suspense.** PRD §8's `WidgetProps` passes
   `data`, `isLoading` and `error` as props, and that contract stays. With
   `use`, a rejected promise goes to "the nearest Error Boundary", and `use`
   "cannot be called inside a try-catch block". Source:
   https://react.dev/reference/react/use. That rules out keeping stale data
   on screen beside an error message.

Suspense still has a place: around a lazily loaded Widget component
(`React.lazy`), which #9 decides.

## Isolation (NFR-2)

- Fetch errors must be caught into state. Error boundaries "do not catch
  errors for … Asynchronous code" or event handlers. Source:
  https://react.dev/reference/react/Component. A rejected `dataFetcher` never
  reaches a boundary unless it is re-thrown during render. The hook catches it
  and the frame shows that Placement's error state.
- The error boundary per Placement is for render errors thrown by the Widget
  component. "There is currently no way to write an Error Boundary as a
  function component", but react-error-boundary is an option. Source:
  https://react.dev/reference/react/Component. A 20-line class in the
  framework avoids the dependency.
- No Tab-level promise, `Promise.all` or shared Suspense boundary, so a slow
  Placement only delays itself.

## Off-screen Tabs and page load

- With no cache, a Placement fetches whenever it mounts: on page load (FR-17)
  and again when its Tab is shown. If inactive Tabs are unmounted, their
  polling stops for free.
- React 19.2's `<Activity mode="hidden">` "hides the children, unmounts
  effects, and defers all updates". Source:
  https://react.dev/blog/2025/10/01/react-19-2. When shown again, React
  restores "their previous state" and re-creates "their Effects". Source:
  https://react.dev/reference/react/Activity. A hidden Tab would then
  keep its last data with no polling, and refresh when shown, with no cache.
  Activity is React 19.2 or later, so this depends on the React range (#5)
  and the performance work (NFR-1).
- The host renders on the server. `dataFetcher` is client code with no
  backend assumption, so Placements render their loading state on the server
  and fetch after hydration. React Router's `useRevalidator` re-runs "the
  data on the page" (route loaders). Source:
  https://reactrouter.com/api/hooks/useRevalidator. It is route-wide, not per
  Placement, and belongs to one host, so the package cannot use it.

## When to pick differently

- **Caching comes into scope.** Examples: instant Tab switches with cached
  data, two Placements of one Widget sharing one request, or Tab-level shared
  filters (out of scope in PRD §4.2). Then use `@tanstack/query-core` (or
  `react-query`) as a regular dependency, with a private client passed
  explicitly (design 3 above), behind the same internal hook. The Widget
  contract does not change.
- **Products want Widget data in their own TanStack devtools**, or want to
  invalidate Widget data from their own mutations. Then add an optional
  peer (`peerDependenciesMeta`, which npm does "not automatically install")
  and an optional `queryClient` prop on `DashboardProvider`, falling back to
  the internal hook. Source:
  https://docs.npmjs.com/cli/v11/configuring-npm/package-json#peerdependencies
- **Push refresh (SSE or WebSocket) comes back into scope.** That is a
  subscription model, a different contract, and its own decision.

## Facts and questions for later tickets

For **#9, the Widget contract**:

1. **Add `signal: AbortSignal` to `WidgetDataContext`**, so a `dataFetcher`
   can cancel its request on unmount, on refresh, or when a newer poll
   starts. TanStack and the recommended hook both provide one.
2. **Who shows loading and errors.** ADR 0006 gives the frame the loading,
   empty and error states, but PRD §8's `WidgetProps` still passes
   `isLoading`, `error` and `onRefresh` to the Widget. Decide whether the
   Widget renders only once data exists, and whether `onRefresh` stays in
   `WidgetProps` when the frame owns the refresh control.
3. **Stale data with an error.** Can a Widget receive non-null `data` and an
   `error` together (a failed refresh after a good load)? Recommended: yes,
   with the frame showing the error in the sync status.
4. **A minimum `refreshInterval`**, for example 5,000 ms, so one
   registration cannot poll a Product's backend every 100 ms. Also confirm
   the unit (ms) and that `0` or absent means off.
5. **Per-Placement data or per-Widget data.** `WidgetDataContext` carries
   `instanceId` and `tabId`, so data is per Placement and two Placements of
   one Widget fetch twice. Confirm this, given "Placements carry no
   per-Placement settings in v1".
6. **No library types in the contract**, so the internals can be swapped
   later.

For **#5, React range and internal state**: the hook needs nothing beyond
React 18. Using `<Activity>` for hidden Tabs needs 19.2 or later.

For **#6, package layout**: `@tanstack/react-query` leaves the peer list in
PRD §10.1. No data-fetching dependency is bundled.

For **#11, the prototype**: check that a slow and a failing `dataFetcher` on
one Tab leave their neighbours interactive, and that the sync status reads
well during a background refresh.
