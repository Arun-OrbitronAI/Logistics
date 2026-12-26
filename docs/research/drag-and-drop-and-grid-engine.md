# The drag-and-drop and grid engine

Research for issue #2. As of 2026-12-26. Numbers in brackets are the sources at the end.

## Question

Which library should drive the fixed-size Widget grid and the drag-and-drop
reordering of Placements (FR-8, FR-9) and Tabs (FR-3)? The PRD names
`@dnd-kit/core` 6 and `@dnd-kit/sortable` 10. Do we also need a grid-packing
algorithm, and which one?

## Answer

Use **`@dnd-kit/react` (0.5.x, pinned to an exact version)** for both Placements
and Tabs. Store each Tab's Layout as an **ordered list of Placements**, and lay
it out with **CSS Grid sparse auto-placement** (`grid-auto-flow: row`, each
Placement spanning its columns × rows). The browser does the packing, so we need
**no packing library**. Each Placement and Tab also gets **Move actions in a
menu** (earlier, later, first, last), so nothing requires dragging.

Drop the PRD's `@dnd-kit/core` 6 / `@dnd-kit/sortable` 10. Their own docs now
tell new users to use the new version. They have had no npm release since
December 2024, and they have no sorting strategy for items of different sizes.
react-grid-layout and gridstack lose on keyboard access. Pragmatic drag and drop
loses on keyboard dragging and on its native drag previews.

## What the grid needs (from the PRD)

- FR-8: a column grid. Each Placement has a fixed columns × rows size taken from
  its Widget's `gridSize`. No resizing (out of scope).
- FR-9, FR-3: drag to reorder Placements within a Tab, and drag to reorder Tabs.
- NFR-4: works at 1280px and wider, and reflows predictably below that.
- NFR-6: tree-shakeable. NFR-1: first load within 3s.
- NFR-8: WCAG 2.1 AA for everything the framework draws. For drag-and-drop that
  means 2.1.1 Keyboard [24], 1.3.2 Meaningful Sequence [25], 2.4.3 Focus Order
  [26], and 4.1.3 Status Messages for announcements [27]. WCAG 2.2 adds 2.5.7
  Dragging Movements (a way to do it without dragging) [28]. It is not required
  under 2.1, but the Move menu satisfies it for free.
- Host: React 19.2, React Router 8.3 with server rendering, Vite 7.

## The candidates at a glance

Sizes: measured min+gz, React excluded (see Method). Downloads: npm, week of 2026-12-19 to 2026-12-25 [29].

| Candidate                            | Latest (date) [1]            | React peer   | Weekly downloads | Min+gz  | Keyboard move    |
| ------------------------------------ | ---------------------------- | ------------ | ---------------- | ------- | ---------------- |
| classic `@dnd-kit/core` + `sortable` | 6.3.1 / 10.0.0 (2024-12-05)  | 16.8+        | 44.4M            | 15.1 KB | Yes, built in    |
| `@dnd-kit/react`                     | 0.5.4 (2026-12-12); 0.6 beta | 18, 19       | 2.9M             | 39.6 KB | Yes, built in    |
| Pragmatic drag and drop              | 4.0.2 (2026-12-20)           | none (core)  | 3.4M             | 7.4 KB  | No (menus)       |
| react-grid-layout                    | 3.1.0 (2026-12-17)           | 16.3+        | 5.9M             | 32.6 KB | No (resize only) |
| gridstack                            | 14.1.1 (2026-11-17)          | wrapper only | 0.9M             | 27.5 KB | No               |

## Classic @dnd-kit (`core` 6, `sortable` 10): the PRD's pick

- **Maintenance.** No npm release since 6.3.1 on 2024-12-05 [1]. The old code
  now lives on the `master` branch. It gets occasional fixes (latest
  2026-12-12), but two changesets have sat there unreleased since
  October–November 2026 [2]. The `main` branch holds only the new packages [3].
- **The project is steering people away.** The legacy docs show a banner:
  "There's a new version of @dnd-kit available. We recommend you use the latest
  version instead." [4] The maintainer closes old issues, the React 19 request
  (#1511) among them, by pointing to the rewrite [5].
- **Fixed-size grid.** It has no built-in sorting strategy for items of
  different sizes. For `grid-column: span 2` items, the maintainer advises
  reordering in `onDragOver` with a strategy that returns `null` [6]. He calls
  that "buggy", because collision detection can keep "hesitating between two
  positions" and can overflow the stack [7]. Our Placements are 1×1, 1×2, 2×2
  and 3×2, which is exactly this case.
- **Accessibility.** It is strong. It has a keyboard sensor, live-region
  announcements, and screen-reader instructions you can customize. The built-in
  instructions are English only [8].
- **Size.** 15.1 KB min+gz (measured). It tree-shakes well.

**Verdict:** good accessibility, but it is in maintenance mode, and our
mixed-size grid is the one case it handles badly.

## New @dnd-kit (`@dnd-kit/react`, `@dnd-kit/dom`)

- **Maintenance.** Active. The repo was pushed 2026-12-21, has many commits in
  December, and is MIT licensed [3]. Releases since 0.1.0 (April 2025): 0.2.0
  (Dec 2025), 0.3.0 (Feb 2026), 0.4.0 (Apr 2026), 0.5.0 (Jun 2026), 0.5.4
  (2026-12-12) [1]. It is still **0.x**, so a minor release may break the API.
  The React peer range is `^18.0.0 || ^19.0.0` [1].
- **How it sorts.** `OptimisticSortingPlugin` moves the actual DOM nodes during
  a drag (using `moveBefore` where the browser supports it [9]), so the browser
  re-runs CSS Grid placement. This is what makes items of different sizes
  workable without a custom strategy. Recent fixes go at the oscillation problem
  directly: "recheck competing layout changes when an absolute move settles",
  and an open issue about a stale drop target, #2198 [9][10]. The official grid
  story uses CSS Grid with `gridAutoFlow: 'dense'` but **all items the same
  size** [11]. **We found no official example with mixed spans.** That is the
  main thing a spike must prove.
- **Accessibility.** The Accessibility plugin is on by default [12]. It adds
  `tabindex`, `aria-roledescription`, `aria-describedby` instructions and a live
  region. It **keeps an existing `role`** and only adds `role="button"` when the
  element has no role, explicit or implicit [12]. That matters for `role="tab"`
  on Tabs. The default instructions are: Space to pick up, arrow keys to move,
  Space to drop, Escape to cancel. The default announcements use the item's
  **id** (e.g. "Picked up draggable item 3") [13], so we must replace them with
  Placement and Tab names, run through the PRD's i18n strings. Moving with the
  keyboard in a grid works by direction (`SortableKeyboardPlugin`, closest
  corners) [14].
- **React 19.** Issue #2116 (open): in React 19 development with `StrictMode`,
  `DragDropProvider` can keep a manager that has already been destroyed. Its
  cleanup sits in `useInsertionEffect`, and that code is still on `main` today
  [15][16]. It only happens in development, but the reference host must be
  checked for it.
- **SSR.** We rendered `DragDropProvider` + `useSortable` with
  `react-dom/server` and got plain markup without errors (see Method). That is
  what React Router's server render needs.
- **Size.** 39.6 KB min+gz for provider + sortable + `move`. `@dnd-kit/dom`
  alone is 73 KB minified, and `@preact/signals-core` comes along (measured).
  That is 2.6× classic. `sideEffects: false` and separate subpath exports are
  declared [1].

**Verdict:** the only candidate that combines built-in keyboard dragging and
announcements, active upkeep, React 19 support, and a sorting model that fits
mixed spans. The costs are 0.x churn, roughly 25 KB more than classic, and one
open StrictMode bug.

## Pragmatic drag and drop (`@atlaskit/pragmatic-drag-and-drop`)

- **Maintenance.** Very active. The repo is a daily "Synchronise latest
  changes" mirror of Atlassian's internal monorepo [17]. It is Apache-2.0
  [17]. The core has had **three major versions in 2026** (2.0.0 June, 3.0.0
  August, 4.0.0 September), all about moving import paths. 4.0.0 removed the old
  paths that 3.0.0 had kept as shims [18].
- **Model.** It wraps the browser's native HTML drag-and-drop. The core has no
  React dependency [1]. It gives you events and drop targets. Moving the other
  items during a drag, the drop indicators and the grid layout are all ours to
  build.
- **Accessibility.** The core "does not enable accessible controls
  automatically". Atlassian's guidance is to "always provide alternatives to
  dragging" (menu actions, live-region announcements, restoring focus). It
  advises _against_ arrow-key moves for most experiences [19]. So there is **no
  keyboard dragging**, by design. The React accessibility package depends on
  `@emotion/react`, `@atlaskit/tokens` and `@atlaskit/primitives` [1], which
  clashes with our Tailwind v4 and shadcn/ui choice.
- **Limits of native drag-and-drop.** The cursor during a drag is fixed by
  `dropEffect`, so no `grabbing` cursor. On Windows, **any native drag preview
  wider or taller than 280px is heavily dimmed** in every browser [20]. A 2×2 or
  3×2 Placement will be bigger than that, unless we draw a small custom preview.
- **Size.** 7.4 KB min+gz for the element adapter, `combine`, `reorder` and
  closest-edge hitbox (measured). The smallest by far.

**Verdict:** a credible accessible pattern built on menus, and the smallest
bundle. But every bit of the grid interaction is ours to build, the drag preview
looks poor for large Placements, and the major versions churn.

## react-grid-layout

- **Maintenance.** Very active. 2.0 (Dec 2025) was a TypeScript rewrite with
  hooks and tree-shakeable ESM entry points. 3.0.0 (2026-12-15) dropped its
  legacy wrappers. 3.1.0 came out 2026-12-16 [21]. MIT, 2 open issues [1].
- **Model.** Every Placement has `x, y, w, h`, positioned absolutely with
  transforms, and a compactor (vertical by default) closes the gaps. `Responsive`
  keeps a Layout per breakpoint and generates a missing one from the nearest
  saved one. Since 2.4.0, shrinking `cols` pulls items inside the grid [21].
  Reflow is predictable, but it is a different Layout per breakpoint, not one
  order.
- **Accessibility.** 3.1.0 made **resize** handles keyboard-operable
  (`role="slider"`) [21][22]. There is **no keyboard move** and no
  announcements. The triage note on #1907 calls "full keyboard drag/resize a
  larger enhancement" [23]. Items are absolutely positioned, so DOM order, focus
  order and visual order can drift apart unless we keep the DOM sorted by
  (y, x). That is the risk under WCAG 1.3.2 and 2.4.3 [25][26].
- **SSR.** It needs a measured width (`useContainerWidth`). The README's SSR
  advice is `measureBeforeMount: true` [21], so the grid only appears after the
  client measures. That works against NFR-1.
- **Size.** 32.6 KB min+gz with `Responsive` (it pulls in `react-draggable` and
  `react-resizable`, which we would not use). Its pure `react-grid-layout/core`
  `verticalCompactor` alone is 2.8 KB min+gz (measured). It is worth knowing
  about as a standalone packer.

**Verdict:** the best coordinate-grid engine, built mainly for free placement
and resizing, which we ruled out. Keyboard moving would be our own work.

## gridstack

- **Maintenance.** Active. 14.1.1 (2026-11-17), MIT [1].
- **Model.** Coordinates (`x, y, w, h`), with responsive `columnOpts`
  breakpoints [30]. The library owns the DOM. The React wrapper ships inside the
  package as `gridstack/dist/react` and renders through portals. Its demo app
  depends on React 18.3 [31].
- **Accessibility.** No keyboard move. The accessibility issue (#830) was closed
  as "very unlikely to get fixed" [32].
- **Size.** 27.5 KB min+gz, and importing only `GridStackEngine` costs the same
  (no `exports` map, no `sideEffects` flag) [1]. That fails NFR-6.

**Verdict:** ruled out on accessibility, tree-shaking, and a DOM model that
fights React.

## Do we still need a packing algorithm?

**No, if the Layout is an ordered list of Placements.** CSS Grid's sparse
auto-placement places items in order and "never backtrack[s] to fill holes,"
which "ensures that all of the auto-placed items appear 'in order'" [33]. The
DOM order, focus order, reading order and screen order then stay the same, and
so do the drag model (array `move`) and the keyboard model. Reflow below 1280px
is the same algorithm with fewer columns. We switch the column count with Tailwind
v4 container queries [34] and cap each span at the current column count.

**Avoid `grid-auto-flow: dense`**, though the dnd-kit story uses it. The
spec says dense packing "may cause items to appear out-of-order" [33]. The CSS
Grid spec requires that grid placement be used "only for visual, not logical,
reordering" [35]. Dense packing would break 1.3.2 and 2.4.3.

The price is **holes**. A 2-column Placement that does not fit at the end of a
row wraps and leaves a gap. We accept that: the User controls the order, and
Templates can be ordered so they have no gaps. If a later ticket insists on a
gap-free grid or free placement, `react-grid-layout/core`'s compactor
(2.8 KB, pure, MIT) is the packer to use. That would bring in the
coordinate-model accessibility work described above.

## Recommendation

1. **Drag-and-drop:** `@dnd-kit/react` + `@dnd-kit/helpers`, pinned exactly.
   Make it a regular dependency of the package, not a peer: the PRD's reason for
   a peer was sharing one copy with NovaOS `components`, and that reason is
   gone. Keep it behind an internal module seam, and never let dnd-kit types
   into the framework's public API, so a 0.x break or a library swap stays
   internal.
2. **Grid:** CSS Grid, sparse auto-placement. The Layout is an ordered list of
   Placements, and each Placement's span comes from its Widget's `gridSize`. No
   packing library.
3. **Accessibility:** use the keyboard sensor with our own announcements (by
   name, through i18n), plus Move menu actions on every Placement and Tab. On
   Tabs, put drag on a separate handle or in the menu: the ARIA tablist pattern
   already uses the arrow keys and Space.
4. **Bundle:** load the drag layer after first paint, rendering the CSS grid
   statically until then. The roughly 40 KB then stays off the NFR-1 critical
   path. The performance ticket owns this.

**The spike that confirms it** (two days at most): Placements of 1×1, 1×2, 2×2
and 3×2 reorder smoothly by pointer, touch and keyboard, with no oscillation; NVDA
and VoiceOver read the announcements by name; React Router 8.3 SSR works;
`StrictMode` in development works (#2116); reflow at 1280px, 1024px and 768px.

## When we would pick differently

- **The spike fails on mixed spans, or 0.x churn is unacceptable:** fall back to
  **Pragmatic drag and drop** with Move menus as the keyboard path (Atlassian's
  own pattern), with small custom drag previews. Classic @dnd-kit is not the
  fallback: it is in maintenance mode, and mixed spans are its known weak spot.
- **Bundle size dominates** (a strict core budget, under about 20 KB for
  drag-and-drop): Pragmatic drag and drop, for the same reasons.
- **Free placement with deliberate gaps, or resizing, comes back into scope:**
  **react-grid-layout 3.x**, and budget for building keyboard move and
  announcements ourselves.
- **Never:** gridstack.

## Facts and questions for later tickets

- **Layout contract:** this recommendation turns "positions per Tab" (FR-10)
  into **an ordered list of Placement ids per Tab**, not x/y. The persistence
  contract ticket must confirm this.
- **Column count:** the PRD gives no column count at 1280px and above, and no
  breakpoints. Placements are at most 3 columns wide, so 4 columns at 1280px
  seems likely. To be decided, along with the narrow-width count (1 or 2).
- **Accessibility acceptance:** the spike's NVDA and VoiceOver script becomes
  the drag-and-drop acceptance check.
- **Performance:** whether to load the drag layer after first paint (about
  40 KB min+gz) counts against the core budget.
- **React range:** `@dnd-kit/react` supports React 18 and 19, so NFR-7 still
  holds.

## Method

Package facts come from `npm view` and the GitHub API on 2026-12-26. We measured sizes by installing each package with
`--ignore-scripts`, bundling a typical import set for each (provider, sortable
hook and move helper, or the nearest equivalent) with esbuild (`--bundle
--minify --format=esm`, React external) and running `gzip -9`. We tested SSR with `react-dom/server` `renderToString` on React
19.3.1 (same major as the host's 19.2).

## Sources

1. npm registry, `npm view` for each package named above: https://www.npmjs.com/
2. dnd-kit `master` branch (classic) and its `.changeset`: https://github.com/clauderic/dnd-kit/tree/master
3. dnd-kit `main` branch and README: https://github.com/clauderic/dnd-kit
4. dnd-kit legacy docs banner: https://dndkit.com/legacy/introduction/installation
5. dnd-kit #1511, "Support React 19": https://github.com/clauderic/dnd-kit/issues/1511
6. dnd-kit #720, differently sized grid items: https://github.com/clauderic/dnd-kit/issues/720
7. dnd-kit #77, sortable grid with different item sizes: https://github.com/clauderic/dnd-kit/issues/77
8. Classic accessibility guide: https://docs.dndkit.com/guides/accessibility
9. dnd-kit `main` commits, Dec 2026: https://github.com/clauderic/dnd-kit/commits/main
10. dnd-kit #2198: https://github.com/clauderic/dnd-kit/issues/2198
11. Grid story: https://github.com/clauderic/dnd-kit/blob/main/apps/stories/stories/react/Sortable/Grid/GridSortableApp.tsx
12. Accessibility plugin: https://github.com/clauderic/dnd-kit/blob/main/packages/dom/src/core/plugins/accessibility/Accessibility.ts
13. Default announcements: https://github.com/clauderic/dnd-kit/blob/main/packages/dom/src/core/plugins/accessibility/defaults.ts
14. Keyboard sorting: https://github.com/clauderic/dnd-kit/blob/main/packages/dom/src/sortable/plugins/SortableKeyboardPlugin.ts
15. dnd-kit #2116, React 19 StrictMode: https://github.com/clauderic/dnd-kit/issues/2116
16. `DragDropProvider` source: https://github.com/clauderic/dnd-kit/blob/main/packages/react/src/core/context/DragDropProvider.tsx
17. Pragmatic drag and drop repo and LICENSE: https://github.com/atlassian/pragmatic-drag-and-drop
18. Core changelog: https://github.com/atlassian/pragmatic-drag-and-drop/blob/main/packages/core/CHANGELOG.md
19. Accessibility guidelines: https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines
20. Web platform design constraints: https://github.com/atlassian/pragmatic-drag-and-drop/blob/main/packages/documentation/constellation/07-web-platform-design-constraints/index.mdx
21. react-grid-layout CHANGELOG and README: https://github.com/react-grid-layout/react-grid-layout/blob/master/CHANGELOG.md
22. react-grid-layout PR #2379: https://github.com/react-grid-layout/react-grid-layout/pull/2379
23. react-grid-layout #1907: https://github.com/react-grid-layout/react-grid-layout/issues/1907
24. WCAG 2.1, 2.1.1 Keyboard: https://www.w3.org/WAI/WCAG21/Understanding/keyboard.html
25. WCAG 2.1, 1.3.2 Meaningful Sequence: https://www.w3.org/WAI/WCAG21/Understanding/meaningful-sequence.html
26. WCAG 2.1, 2.4.3 Focus Order: https://www.w3.org/WAI/WCAG21/Understanding/focus-order.html
27. WCAG 2.1, 4.1.3 Status Messages: https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html
28. WCAG 2.2, 2.5.7 Dragging Movements: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
29. npm downloads API: https://api.npmjs.org/downloads/point/last-week/react-grid-layout
30. gridstack README: https://github.com/gridstack/gridstack.js
31. gridstack React wrapper: https://github.com/gridstack/gridstack.js/tree/master/react
32. gridstack #830: https://github.com/gridstack/gridstack.js/issues/830
33. CSS Grid 1, `grid-auto-flow: dense`: https://www.w3.org/TR/css-grid-1/#grid-auto-flow-property
34. Tailwind CSS container queries: https://tailwindcss.com/docs/responsive-design#container-queries
35. CSS Grid 1, Reordering and Accessibility: https://www.w3.org/TR/css-grid-1/#order-accessibility
