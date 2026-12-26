# The React range and internal state

Research for issue #5, as of 2026-12-26. The question: which React versions the
framework package should support, what should hold its internal state (Tabs,
Layouts, edit and drag state, the debounced autosave queue with versioned
writes), and whether `crypto.randomUUID` can replace nanoid.

The PRD's picks under review: NFR-7 "React 18.x and 19.x peer compatibility",
§10.1 `react` / `react-dom` `^18 || ^19`, §10.2 bundled `zustand ^5.x` and
`nanoid ^5.x`, and §12 "CI matrix vs React 18 + 19".

## Recommendation

1. **Peer range `react` and `react-dom` `^19.2.0`. Drop React 18.** React 18 has
   had no release since April 2024. Supporting it would rule out the APIs the
   framework wants most: `<Activity>` for hidden Tabs, `useEffectEvent` for
   polling, `ref` as a prop (which current shadcn/ui components rely on), and
   `useOptimistic`. It would also need a second test harness, since the
   reference host's React Router 8 requires React 19.2.7 or later. Amend NFR-7
   to "React 19.2 or later within 19.x", and the §12 CI matrix to "the floor
   19.2.x and the latest 19.x".
2. **Keep zustand: `zustand ^5.1` as a regular `dependency`, not inlined.**
   Create one vanilla store per `DashboardProvider` with `createStore`, pass it
   through React context, and read it with `useStore` and selectors. The
   autosave queue is plain code that subscribes to the store, outside React.
   zustand's React core is a thin layer over `useSyncExternalStore` (about 770
   bytes gzipped, measured). A hand-rolled store saves those bytes but means
   owning the same code. Context with reducers re-renders every consumer and
   gives the autosave queue nothing to subscribe to.
3. **Drop nanoid.** Make IDs with one internal `newId()` that calls
   `crypto.randomUUID()` where it exists and otherwise builds a version 4 UUID
   from `crypto.getRandomValues()`. `randomUUID` is Baseline across browsers
   and present in every supported Node version, but browsers expose it only in
   secure contexts. A Product served over plain HTTP on a LAN host would not
   have it. `getRandomValues` has no such limit.

## 1. The React range

### Where React stands in December 2026

- The latest release is **19.3.1**. The 19.x minors: 19.0 (2024-12-05), 19.1
  (2025-03-28), 19.2 (2025-10-01) and 19.3 (2026-09-09).
  ([npm registry: react](https://registry.npmjs.org/react),
  [react.dev/versions](https://react.dev/versions))
- **React 18's last release is 18.3.1, published 2024-04-26**, and its docs are
  archived as a previous version. ([react.dev/versions](https://react.dev/versions))
- **The 19.0, 19.1 and 19.2 lines still get patches.** For example 19.0.9,
  19.1.10 and 19.2.9 were all published on 2026-10-14.
  ([npm registry: react](https://registry.npmjs.org/react))
- The versioning policy sets no end-of-life dates. It promises only: "If we
  learn of a security vulnerability in React, we release a backported fix for
  all major versions that are affected by the vulnerability." React 18 is
  therefore not formally end-of-life, but it gets no features and no
  non-security fixes.
  ([versioning policy](https://react.dev/community/versioning-policy))
- The December 2025 vulnerabilities hit only the 19.x `react-server-dom-*`
  packages; apps without Server Components were unaffected. They do not bear
  on the range.
  ([React blog, 2025-12-03](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components))
- No React 20 has been announced.
  ([React 19.3 post](https://react.dev/blog/2026/09/09/react-19-3))

### What major libraries declare (npm registry, 2026-12-26)

Most leading libraries still accept React 18, and several accept 16 and 17.
The exceptions are frameworks that build on React 19 features.

- **Accept React 18 (and often older):** `@tanstack/react-query` 5.108.10
  (`^18 || ^19`), `radix-ui` 1.10.0 (`^16.8` to `^19.0`), `@base-ui/react`
  1.10.0 (`^17 || ^18 || ^19`), `recharts` 3.11.3 (`^16.8.0` to `^19.0.0`),
  `@dnd-kit/core` 6.3.1 (`>=16.8.0`), `@dnd-kit/react` 0.5.4 (`^18 || ^19`),
  `react-hook-form` 7.94.0, `motion` 15.0.3, `@tanstack/react-table` 9.3.8
  (`>=18`), `react-aria-components` 1.23.0, `zustand` 5.1.1 (`>=18`,
  optional), `jotai` 3.1.1 (`>=18`), `next` 16.5.3 (`^18.2.0 || ^19.0.0`).
- **Require React 19.2:** `react-router` 8.5.5, and 8.0.0 before it
  (`>=19.2.7`).

Sources: the npm registry entry of each package, for example
[registry.npmjs.org/@tanstack/react-query](https://registry.npmjs.org/@tanstack/react-query)
and [registry.npmjs.org/react-router](https://registry.npmjs.org/react-router).
React Router 7 still accepted `>=18`. Version 8.0.0 (2026-06-17) raised the floor
to 19.2.7.

The ecosystem has not dropped React 18, so peer conflicts alone do not force
the choice. The decision rests on what React 18 support would cost this
package, and on whether any Product needs it.

### What supporting React 18 would cost

- **No `<Activity>`** (added in 19.2). Activity "hides the children, unmounts
  effects, and defers all updates", and keeps the state of hidden parts of the
  UI. That is how inactive Tabs should behave: their Placements keep their state
  and stop polling while hidden, and switching back is instant. It directly
  serves NFR-1 and the PRD §12 risk "many widgets on one tab".
  ([React 19.2 post](https://react.dev/blog/2025/10/01/react-19-2))
- **No `useEffectEvent`** (added in 19.2). It lets the polling Effect for
  FR-19 refresh intervals read the latest props without restarting the
  interval. ([React 19.2 post](https://react.dev/blog/2025/10/01/react-19-2))
- **No `ref` as a prop.** React 19 passes `ref` to function components, and
  "in future versions we will deprecate and remove `forwardRef`". shadcn/ui's
  current components are "updated for Tailwind v4 and React 19", with "the
  forwardRefs removed". Copied into a package that must also run on React 18,
  those components would lose their refs, which matters for focus management in
  dialogs and drag handles (NFR-8). Every primitive would have to be rewritten
  with `forwardRef`.
  ([React 19 post](https://react.dev/blog/2024/12/05/react-19),
  [shadcn/ui Tailwind v4 notes](https://ui.shadcn.com/docs/tailwind-v4))
- **No `useOptimistic`, `useActionState` or `use`**, and no ref cleanup
  functions or `<Context>` rendered as a provider. All are React 19 only.
  `useOptimistic` fits saves that show immediately and roll back when a
  versioned write is rejected. ([React 19 post](https://react.dev/blog/2024/12/05/react-19))
- **A second test harness.** The reference host cannot run React 18, because
  `react-router` 8 requires React 19.2.7 or later. A React 18 CI leg would need
  its own component-test setup, with `@types/react` 18 (still published, at
  18.3.33 on 2026-12-14) alongside 19.
  ([registry: react-router](https://registry.npmjs.org/react-router),
  [registry: @types/react](https://registry.npmjs.org/@types/react))

### Why the floor is 19.2 and not 19.0

`<Activity>` and `useEffectEvent` both arrived in 19.2. The host already
requires 19.2.7 or later. The 19.0 and 19.1 lines still get security patches,
though, so a Product pinned to one of them is a real possibility. A floor of
`^19.0.0` would mean unmounting hidden Tabs instead of using Activity, and
holding the latest refresh callback in a ref instead of `useEffectEvent`. That
is workable, but it is more code to keep for a case no known Product has.

## 2. Internal state

### What the state is

- **Dashboard document**: the ordered Tabs, each Tab's name and its Layout
  (Placements' positions), plus the version from the last successful save.
- **Edit state**: whether the Dashboard is in edit mode, which dialog is open,
  and a pending Tab removal waiting for confirmation (FR-2).
- **Drag state**: what is being dragged and where it would land. The
  drag-and-drop engine (#2) keeps the pointer-level state. The store needs only
  the committed move on drop, and possibly the active item for an overlay.
- **Autosave queue**: dirty since the last save, a debounce timer, one write in
  flight, the next version to send, and a conflict or error to show (NFR-3).

The document and edit state are read by many components (the tab bar, every
Placement, the Catalog dialog). The autosave queue has to watch for changes
outside rendering. Both point to a store with selectors and a `subscribe`.

### What React's docs say

- React recommends built-in `useState` and `useReducer` "when possible". It
  calls `useSyncExternalStore` "mostly useful if you need to integrate with
  existing non-React code".
  ([useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore))
- A snapshot "must be immutable", and repeated `getSnapshot` calls must return
  the same value while the store is unchanged. Rendering on the server without
  `getServerSnapshot` throws.
  ([useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore))
- External store mutations cannot be non-blocking Transitions: "If the store is
  mutated during a non-blocking Transition update, React will fall back to
  performing that update as blocking." React also advises against suspending on
  a store value.
  ([useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore))
  This is acceptable for this state: Tab and Layout edits are small,
  synchronous and user-driven. Data fetching for Widgets (#4) should not live
  in this store.

### The options

**zustand 5 (the PRD's pick).**

- It is active: 5.0.0 shipped 2024-10-14, then roughly monthly releases through
  5.1.1 on 2026-12-22. 5.1.0 added async storage results to `persist` and a
  `rehydrate()` that returns a Promise.
  ([registry: zustand](https://registry.npmjs.org/zustand),
  [zustand releases](https://github.com/pmndrs/zustand/releases))
- v5 "make[s] React 18 the minimum required version". Its peers (`react`,
  `immer`, `use-sync-external-store`) are all optional, so it adds no peer
  conflict for a React 19 package.
  ([migrating to v5](https://github.com/zustandjs/zustand-website/blob/main/docs/en/reference/migrations/migrating-to-v5.md),
  [registry: zustand](https://registry.npmjs.org/zustand))
- **It is small.** In the published 5.1.1 tarball, `esm/vanilla.mjs` is 417
  bytes gzipped and `esm/react.mjs` is 349. `useStore` is a direct call to
  `React.useSyncExternalStore` with a memoized selector and a server snapshot
  from `getInitialState`. (Measured with `gzip -9` on the files from
  `npm pack zustand@5.1.1`.)
- **Its docs recommend the pattern a package needs.** "In cases where
  dependency injection is needed, such as when a store should be initialized
  with props from a component, the recommended approach is to use a vanilla
  store with React context." The guide creates the store in the provider with
  `useState(() => createStore(...))`.
  ([Initialize state with props](https://github.com/zustandjs/zustand-website/blob/main/docs/en/learn/guides/initialize-state-with-props.md))
  One store per `DashboardProvider` keeps two Dashboards on a page apart, and
  keeps server renders in the React Router host from sharing state between
  requests.
- **The pitfall to know.** In v5, "if a selector returns a new reference, it
  may cause infinite loops" ("Maximum update depth exceeded"). The fix is
  `useShallow`.
  ([migrating to v5](https://github.com/zustandjs/zustand-website/blob/main/docs/en/reference/migrations/migrating-to-v5.md))
  A lint rule or a convention (select primitives or use `useShallow`) should
  cover it.

**A hand-rolled store on `useSyncExternalStore`.** The same design with no
dependency: `getState`, `setState`, `subscribe`, and a `useDashboardStore`
hook. It saves about 770 bytes gzipped. In return, the package owns selector
memoization, the server snapshot and a shallow-compare helper, and loses
zustand's devtools middleware. It is a close call, and zustand wins it on
tested, documented code at no real size cost. If a later bundle budget (map:
"Performance") makes every byte count, this is the fallback, and the vanilla
store interface keeps the switch small.

**React context with `useReducer`.** This is React's default advice. Two
things count against it here. A context value change re-renders every
consumer, so a Layout change would re-render every Placement on the Tab unless
the state is split across many contexts. And a reducer has no `subscribe`, so
the autosave queue would have to run from an Effect that watches state, which
ties saving to rendering. Reducers are still the right way to write the
transitions: zustand actions can call a pure `reduce(state, event)` function,
which keeps the logic testable without React.

**jotai 3.1.1.** Atom-based and well maintained, with peer `react >=18`. It
suits many independent pieces of state. This state is one document saved as a
unit with a single version, which fits a single store better.
([registry: jotai](https://registry.npmjs.org/jotai))

**Others.** `@tanstack/store` 0.11.3 is still 0.x, so minor releases may
break, which a strict-semver package cannot pass on. `@xstate/store` 4.3.0 is
event-driven and capable, but brings a larger API than this state needs. valtio
is at `3.0.0-alpha.0`.
([registry: @tanstack/store](https://registry.npmjs.org/@tanstack/store),
[@xstate/store](https://registry.npmjs.org/@xstate/store),
[valtio](https://registry.npmjs.org/valtio))

### How the pieces fit

- A vanilla zustand store holds the Dashboard document, the edit state and
  the save status. Actions call pure transition functions.
- The autosave queue is a plain module given the store and the
  `PersistenceAdapter`. It calls `store.subscribe`, debounces, sends one
  versioned write at a time, folds in changes made during a write, and records
  conflicts and errors in the store. It needs no React, so it can be tested
  with fake timers alone.
- zustand's `persist` middleware is not used. The `PersistenceAdapter` is the
  persistence, and versioned writes are its job (#7).
- Drag-over state stays in the drag-and-drop engine (#2). The store changes only
  on drop, so a drag does not re-render every Placement on each pointer move.

**Bundled or not.** The PRD says "bundled". List zustand under
`dependencies` and leave it out of the built output. A Product that also uses
zustand v5 then shares one copy. Each store is independent, so two copies would
still work, just with duplicate bytes. How the build marks it external belongs
to #6.

## 3. `crypto.randomUUID` instead of nanoid

### Availability

- **Browsers**: Chrome and Edge 92, Firefox 95, Safari and iOS Safari 15.4.
  MDN marks it Baseline "widely available… since March 2022". Also available
  in Web Workers.
  ([MDN: Crypto.randomUUID](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID),
  [MDN browser-compat-data, `api/Crypto.json`](https://github.com/mdn/browser-compat-data/blob/main/api/Crypto.json))
- **Node**: `crypto.randomUUID()` in the `crypto` module since 14.17.0 and
  15.6.0. The global `crypto` has been available without a flag since 19.0.0
  and stopped being experimental in 23.0.0. Every maintained Node line (22, 24
  and 26 are LTS in December 2026) has it. React Router 8 requires Node
  22.22.0 or later. Node 26.1.0 also added `crypto.randomUUIDv7()`, which has
  no browser equivalent.
  ([Node crypto docs](https://nodejs.org/api/crypto.html),
  [Node globals docs](https://nodejs.org/api/globals.html),
  [Node release index](https://nodejs.org/dist/index.json),
  [registry: react-router](https://registry.npmjs.org/react-router))
- **Deno** 1.11 and **Bun** 1.0 have it.
  ([browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/api/Crypto.json))

### The secure-context limit

- The Web Cryptography spec declares `[SecureContext] DOMString randomUUID();`.
  `getRandomValues` carries no such attribute.
  ([W3C Web Cryptography](https://w3c.github.io/webcrypto/))
- Secure means `https`, `wss`, `file`, `localhost` and `*.localhost`, or a
  loopback IP. A page at `http://192.168.x.x` or another plain-HTTP intranet
  host is not secure, and there `crypto.randomUUID` is simply absent.
  ([MDN: Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts))

So `crypto.randomUUID` covers every supported runtime except a Product
served over plain HTTP from a non-localhost host. That is a plausible case for
internal analytics tools, so the package should not depend on it alone.

### nanoid today

nanoid is now 6.0.2. 6.0.0 (2026-07-12) made generation four times faster and
dropped Node 18 and 20. Its `engines` field is `node ^22 || ^24 || >=26`. The
browser build is about 500 bytes gzipped (measured). It uses `getRandomValues`,
so it works in insecure contexts.
([nanoid changelog](https://github.com/ai/nanoid/blob/main/CHANGELOG.md),
[registry: nanoid](https://registry.npmjs.org/nanoid))
The PRD's `^5.x` is a major behind.

### The decision

A dependency is not needed. One internal function:

```ts
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // RFC 9562 variant
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
```

Test both branches by stubbing `crypto.randomUUID`. The persistence contract
(#7) should treat Tab and Placement IDs as opaque strings, so the format can
change later, for example to UUIDv7 once browsers have it, without a data
migration.

## When to choose differently

- **A Product that must adopt in v1 runs React 18.** Then use the range
  `^18.3.1 || ^19.0.0`. That means `forwardRef` primitives instead of current
  shadcn/ui, no Activity or `useEffectEvent`, and a separate React 18 test
  harness outside the host. zustand and `newId()` are unaffected.
- **A Product is pinned to React 19.0 or 19.1.** Use the floor `^19.0.0`,
  unmount hidden Tabs instead of using Activity, and use a ref instead of
  `useEffectEvent`.
- **The bundle budget is tight to the byte.** Replace zustand with the
  hand-rolled store behind the same vanilla interface.
- **The state grows into many independent pieces** (for example per-Placement
  settings edited in place). Look again at jotai.
- **Every Product is guaranteed HTTPS.** `newId()` can call
  `crypto.randomUUID()` alone.

## Facts and questions for other tickets

- **Map, Testing and docs**: the CI matrix becomes React 19.2.x (the floor)
  and the latest 19.x. Optionally add the `canary` tag as a non-blocking job to
  see React 20 coming.
- **#2 drag-and-drop**: `@dnd-kit/core` 6.3.1 was last published 2024-12-05.
  `@dnd-kit/react` is at 0.5.4 (pre-1.0, 2026-12-18). Both accept React 19.
  The store expects drop events only.
- **#4 data fetching**: Widget data stays out of this store, partly because
  store mutations cannot be Transitions. Activity-hidden Tabs unmount their
  Effects, which pauses polling for free.
- **#6 package layout**: zustand goes under `dependencies`, external to the
  build. No nanoid.
- **#7 persistence**: IDs are opaque strings. The autosave queue needs the
  adapter to accept an expected version and report a conflict.
- **#9 Widget contract**: the PRD's `WidgetDataContext.instanceId` names a
  Placement. The glossary avoids "instance", so the contract ticket should
  decide whether to rename it to `placementId`.
- **Open question for the Product owners**: does any OrbitronAI Product,
  FlowNova first, run React 18 or a 19.x below 19.2, or serve its pages over
  plain HTTP from a non-localhost host? The recommendation assumes no for the
  React part. `newId()` covers the HTTP case either way.
