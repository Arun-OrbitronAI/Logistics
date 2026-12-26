# Charting library for the base Widgets

Research for issue #3, as of 2026-12-26. The question: which charting library
the base chart Widgets (line, bar, pie/donut, stacked area) are built on, and
how the package depends on it. The PRD names Recharts 3, "peer/lazy" (PRD
§10.1). This note tests that choice against ECharts, visx, Nivo, Victory,
Unovis and TanStack Charts (a contender released after the PRD was written).

## Recommendation

**Keep Recharts, at `^3.11`, as an optional peer dependency that only the
`./widgets` entry point imports. Each base chart Widget loads it lazily.**
TanStack Charts is the strongest challenger. It wins on bundle size, server
rendering, default accessibility and CSS-variable theming. But it reached 1.0
twelve weeks ago, and one author wrote 468 of its 537 commits. Recharts is the
mature choice. It has the largest ecosystem, it is very active, and shadcn/ui's
charts wrap it, so a Product that registers its own chart Widgets will most
likely use Recharts too. A peer dependency lets the base Widgets and the
Product's Widgets share one copy.

Keep the swap cheap: no Recharts type or prop may appear in the public
interface of the base Widgets. Then moving to TanStack Charts later changes no
contract. See "When to pick differently" below.

## Evidence

### Bundle size and tree-shaking (NFR-6)

Measured for this note with esbuild 0.25.12 (`--bundle --minify --format=esm`,
React and React DOM external, `NODE_ENV=production`, gzip -9). Each "four
charts" entry imports what the four base chart Widgets need: line, bar,
pie/donut and area or stack, plus axes, grid, tooltip and legend where the
library has them. "Line only" imports one line chart with axes.

| Library (version)       | Four charts, gzip | Line only, gzip | Notes                                                        |
| ----------------------- | ----------------: | --------------: | ------------------------------------------------------------ |
| TanStack Charts 1.6.1   |             51 kB |           38 kB | subpath entries (`/polar`, `/scales/*`, `/react`)            |
| visx 4.0.0 (`xychart`)  |             60 kB |           53 kB | low-level; you write more yourself                           |
| Unovis 1.9.0            |             70 kB |           49 kB |                                                              |
| Victory 38.2.1          |            106 kB |           84 kB |                                                              |
| Nivo 0.99.0             |            119 kB |           98 kB |                                                              |
| **Recharts 3.11.3**     |        **149 kB** |      **123 kB** | Redux Toolkit, immer, reselect and decimal.js-light included |
| ECharts 6.1.0 (`/core`) |            201 kB |          179 kB | zrender alone is 187 kB minified                             |

- Recharts tree-shakes poorly. The line-only bundle is 83% of the four-chart
  one, because its Redux state layer (`es6/state`, 67 kB minified) and
  utilities load for any chart. The package declares `sideEffects: false` and
  depends on `@reduxjs/toolkit`, `react-redux`, `immer`, `reselect` and
  `es-toolkit` ([npm registry](https://registry.npmjs.org/recharts)).
- TanStack's own comparison, measured on 2026-12-19, is close to these
  figures: TanStack 43.6–49.9 kB, and Recharts 97–113 kB with React
  externalized
  ([TanStack Charts: Compare Libraries](https://tanstack.com/charts/latest/docs/comparison)).
  That is a vendor page; the table above is the independent check.
- TanStack Charts promises that "a consumer that does not import a capability
  must not gain its dependencies", and backs it with per-entry bundle gates
  ([Stable Compatibility](https://tanstack.com/charts/latest/docs/compatibility)).
  Pie and donut charts live behind the opt-in `@tanstack/charts/polar` entry
  ([Polar and Radar](https://tanstack.com/charts/latest/docs/examples/polar-and-radar)).

What this means for NFR-6: the core of the framework pays nothing with any
library, provided the library sits behind `./widgets` and loads lazily. The
cost lands only on a Product that renders a base chart Widget: about 149 kB
gzip with Recharts or 51 kB with TanStack Charts, fetched after first paint. If
the Product already ships Recharts for its own Widgets, the extra cost is about
zero.

### Lazy loading

Every candidate is a plain ES module and can sit behind `React.lazy` and a
dynamic `import()`. None needs a global setup step, except ECharts, which
registers each chart type with `echarts.use([...])`
([npm exports map](https://registry.npmjs.org/echarts)). Lazy loading does not
separate the candidates. Where the import sits does: see "Dependency shape".

### Theming through CSS variables

The framework ships one precompiled Tailwind v4 stylesheet, built with
`prefix(ad)`, with `--ad-*` variables scoped to the framework root (finding of
the package-layout research, #6). The host's theme uses `oklch()` colours
(`app/app.css`). So a chart must take its colours from `var(--ad-…)` at
runtime, and it must not need unprefixed Tailwind classes.

- **Recharts.** SVG attributes pass `var(--x)` through to the DOM. Recharts
  3.11 added themes: "Because theme values are handed to the DOM unchanged, any
  valid CSS value works - including `var(--token)`". It also added an
  `autoTheme` built from CSS `light-dark()`
  ([Recharts theming guide](https://recharts.github.io/en-US/guide/theming/),
  [v3.11.0 release](https://github.com/recharts/recharts/releases/tag/v3.11.0)).
  Pin `^3.11` to get themes.
- **shadcn/ui charts.** They wrap Recharts v3 directly ("We do not wrap
  Recharts") and recommend CSS variables (`--chart-1`…) through a
  `ChartConfig`
  ([shadcn chart docs](https://ui.shadcn.com/docs/components/chart)). Recharts
  v3 support landed on 2026-03-23
  ([commit 228b0e3](https://github.com/shadcn-ui/ui/commit/228b0e3ecd)). Their
  `ChartContainer` styles Recharts' internals with unprefixed arbitrary
  variants such as `[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground`
  ([chart.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/radix/ui/chart.tsx)).
  The prefixed build will not compile these classes. The package therefore
  needs its own adapted copy: `ad:`-prefixed classes, or a Recharts 3.11 theme
  object plus plain CSS in the framework stylesheet. It cannot import the
  host's `components/ui/chart.tsx`.
- **TanStack Charts.** Colours come from `currentColor` and six variables,
  `--ts-chart-1`…`--ts-chart-6`, settable "at any container boundary"
  ([Themes and Styling](https://tanstack.com/charts/latest/docs/guides/themes-and-styling)).
  Mapping them is one rule: `--ts-chart-1: var(--ad-chart-1)`. No Tailwind is
  involved.
- **Unovis.** Every SVG attribute is read from a `--vis-*` variable
  ([Unovis theming](https://unovis.dev/docs/guides/theming)). This is a good
  fit.
- **ECharts.** Canvas cannot read CSS variables, and the maintainers closed
  support as not planned: "This feature won't be added since Canvas doesn't
  recognize the CSS variables currently"
  ([apache/echarts#19743](https://github.com/apache/echarts/issues/19743)).
  With the SVG renderer, hover effects still parse colours.
  [#19604](https://github.com/apache/echarts/issues/19604), open, reports that
  the colour parser rejects modern colour syntax. Every theme change would mean
  reading `getComputedStyle` and calling `setOption`.
- **Nivo.** Plain `var()` fills pass through, but derived colours do not. In a
  server-render test, `borderColor: {from: 'color', modifiers: [['darker', 0.6]]}`
  applied to `var(--chart-1)` came out as `rgba(0, 0, 0, 1)`: d3-color 3.1
  cannot parse `var()`. Nivo's derived colours are its usual styling path.

### Accessibility of the charts (NFR-8)

- **Recharts 3.** `accessibilityLayer` is on by default ("in 3.0 it's true by
  default",
  [3.0 migration guide](https://github.com/recharts/recharts/wiki/3.0-migration-guide)).
  The chart surface gets `role="application"` and a tab stop
  ([RootSurface.js](https://unpkg.com/recharts@3.11.3/es6/container/RootSurface.js)).
  ArrowLeft, ArrowRight and Enter move the tooltip between data points
  ([RechartsWrapper.js](https://unpkg.com/recharts@3.11.3/es6/chart/RechartsWrapper.js)).
  `title` and `desc` props exist. 3.11 added pattern fills as a non-colour cue
  ([v3.11.0 release](https://github.com/recharts/recharts/releases/tag/v3.11.0)).
  Not yet verified: how well Pie charts work from the keyboard, and whether
  `role="application"` with no name passes an audit. Test both in the
  accessibility ticket.
- **TanStack Charts.** It requires `ariaLabel` on every chart. The SVG
  renderer emits `role="img"`, a chart roledescription and `<desc>`. Keyboard
  focus over points is on by default
  ([Accessibility guide](https://tanstack.com/charts/latest/docs/guides/accessibility)).
  The server-render test confirmed `role="img"`, `aria-label` and `tabindex` in
  the server HTML.
- **ECharts.** Opt-in `aria` produces a generated description, placed as
  `aria-label` on the container, plus decal patterns. The handbook mentions no
  keyboard navigation
  ([ECharts aria](https://echarts.apache.org/handbook/en/best-practices/aria/)).
- **visx.** It provides primitives only; all accessibility is up to you.
  **Nivo** and **Victory** emit `role="img"` (server-render test), with no
  documented keyboard model.
- **Unovis.** Its theming page offers pattern fills for colour-blind users and
  gives no other accessibility guidance
  ([Unovis theming](https://unovis.dev/docs/guides/theming)).

No library makes a chart meet WCAG 2.1 AA alone. Whichever is picked, the base
Widgets still need a text summary or a "view as table" alternative.

### React 19 support

Peer ranges from the npm registry: Recharts
`react ^16.8 || ^17 || ^18 || ^19`, and it also lists `react-is` as a peer
(install the version that matches React)
([registry](https://registry.npmjs.org/recharts)). TanStack Charts
`^18 || ^19` ([registry](https://registry.npmjs.org/@tanstack/charts)). visx 4
`^18 || ^19`. Nivo `^16.14 … ^19.0`. Victory `>=18`. Unovis `… || ^19`. All
satisfy React 19.2 and NFR-7 (React 18 and 19). In 2025 Recharts 3.1 crashed
under React 19 with Next.js 15; it was fixed
([recharts#6578](https://github.com/recharts/recharts/issues/6578)).

### Server rendering in the React Router host

Tested with `react-dom/server` `renderToString` on React 19.2 and Node 26:

| Library         | Server HTML                                                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Recharts 3.11.3 | Empty `<div class="recharts-wrapper">` at any size, with or without `ResponsiveContainer`, `initialDimension` or `responsive` |
| TanStack Charts | Full SVG, `role="img"`, `aria-label`, `tabindex`; hydrates and adopts it                                                      |
| visx            | Full SVG from primitives (`LinePath`, `Pie`). `XYChart` emits an empty `<svg>`                                                |
| Victory         | Full SVG                                                                                                                      |
| Nivo            | Full SVG at a fixed size; `Responsive*` components emit nothing                                                               |
| Unovis          | Empty container                                                                                                               |
| ECharts         | SVG string via `renderToSVGString()`, outside React                                                                           |

- Recharts 3 moved its state into Redux and effects, so the server renders
  only the wrapper.
  [recharts#5997](https://github.com/recharts/recharts/issues/5997) ("Unable
  to render chart on the server using 3.0.0") is still open. A maintainer
  wrote that "server side rendering has never been explicitly supported"
  ([#6139](https://github.com/recharts/recharts/issues/6139)).
- TanStack documents its SSR size policies (`width` and `height`, or
  `initialWidth` with `height` or `aspectRatio`) and the hydration rules
  ([SSR and Hydration](https://tanstack.com/charts/latest/docs/guides/ssr-and-hydration)).

**Why this matters less than it looks:** a Widget gets its data through
`dataFetcher` on the client (PRD §8 and FR-17, through React Query), so the
server renders a skeleton for each Placement whatever the library. Recharts
does not break hydration; the chart appears once the data arrives. Server
chart markup matters only if a later decision prefetches Widget data in a route
loader, or needs charts without JavaScript (print, email).

### Maintenance health

Commits in the six months from 2026-06-26, latest release, and npm downloads
for the week ending 2026-12-25 (GitHub API; npm downloads API):

| Library         | Commits (6 mo) | Latest release     |  Weekly downloads |  Stars |
| --------------- | -------------: | ------------------ | ----------------: | -----: |
| Recharts        |            828 | 3.11.3, 2026-11-29 |        68,354,519 | 27,971 |
| TanStack Charts |            537 | 1.6.1, 2026-12-22  |  1,833,577 (core) |    894 |
| Unovis          |            491 | 1.9.0, 2026-12-18  |            47,256 |  2,882 |
| ECharts         |             97 | 6.1.0, 2026-05-19  |        11,516,674 | 68,054 |
| Victory         |             69 | 38.2.1, 2026-12-17 |           571,502 | 11,287 |
| Nivo            |              7 | 0.99.0, 2025-05-23 |  1,641,293 (core) | 14,150 |
| visx            |              0 | 4.0.0, 2026-06-11  | 404,626 (xychart) | 21,151 |

Sources:
[recharts releases](https://github.com/recharts/recharts/releases),
[TanStack/charts](https://github.com/TanStack/charts),
[f5/unovis releases](https://github.com/f5/unovis/releases),
[apache/echarts releases](https://github.com/apache/echarts/releases),
[victory releases](https://github.com/FormidableLabs/victory/releases),
[nivo releases](https://github.com/plouc/nivo/releases),
[visx releases](https://github.com/airbnb/visx/releases).

- Recharts ships several releases a month, with many contributors (the
  [v3.10.0 notes](https://github.com/recharts/recharts/releases/tag/v3.10.0)
  list five first-time contributors).
- TanStack Charts: the repository was created on 2026-07-28. 0.1.0 shipped on
  2026-07-31 and 1.0.0 on 2026-10-03
  ([npm](https://registry.npmjs.org/@tanstack/react-charts)). tannerlinsley
  wrote 468 of its 537 commits
  ([contributors](https://github.com/TanStack/charts/graphs/contributors)).
  Since 1.0 it promises semver: breaking changes need a major release
  ([Stable Compatibility](https://tanstack.com/charts/latest/docs/compatibility)).
  Open issues include a hydration bug: a hydrated chart replays its entrance
  animation under StrictMode or `<Activity>`
  ([issues](https://github.com/TanStack/charts/issues)).
- Nivo has had no release in 19 months. visx had one release in two years and
  no commits since.

### Not short-listed

- **MUI X Charts** 9.20: needs `@mui/material` and Emotion as peers
  ([registry](https://registry.npmjs.org/@mui/x-charts)). That brings a second
  styling system into a Tailwind and shadcn/ui framework.
- **Chart.js** 4.6: canvas only (TanStack comparison, above), so CSS
  variables must be resolved by hand, as with ECharts.
- **Tremor**: last release January 2025, React 18 peer only
  ([registry](https://registry.npmjs.org/@tremor/react)).

## Scorecard

✓ good, ~ workable, ✗ poor, for this framework.

| Criterion              |  Recharts 3.11  | TanStack Charts 1.6 |   ECharts 6   | visx 4  | Nivo 0.99 | Unovis 1.9 | Victory 38 |
| ---------------------- | :-------------: | :-----------------: | :-----------: | :-----: | :-------: | :--------: | :--------: |
| Bundle (four charts)   |    ✗ 149 kB     |       ✓ 51 kB       |   ✗ 201 kB    | ✓ 60 kB | ~ 119 kB  |  ✓ 70 kB   |  ~ 106 kB  |
| CSS-variable theme     | ✓ (3.11 themes) |      ✓ native       |       ✗       |    ✓    | ✗ derived |  ✓ native  |     ~      |
| Accessibility defaults |   ✓ keyboard    | ✓ keyboard and name | ~ description |    ✗    |     ~     |     ~      |     ~      |
| React 19               |        ✓        |          ✓          |   ✓ wrapper   |    ✓    |     ✓     |     ✓      |     ✓      |
| SSR markup             | ✗ (low weight)  |          ✓          |       ~       |    ✓    |     ~     |     ✗      |     ✓      |
| Maturity, ecosystem    |    ✓✓ shadcn    | ✗ 12 weeks post-1.0 |       ✓       | ✗ idle  |  ✗ idle   |     ~      |     ~      |

## Dependency shape: peer, bundled or confined

Use an **optional peer, confined to `./widgets`.**

- `peerDependencies: { "recharts": "^3.11" }`, with
  `peerDependenciesMeta: { "recharts": { "optional": true } }`. A Product
  that never imports `./widgets` installs nothing.
- Only modules under the `./widgets` entry import `recharts`. Inside it, each
  chart Widget's `component` is a `React.lazy` wrapper. Registering the base
  Widgets in the Catalog therefore costs nothing until a chart Placement
  renders, which also suits PRD §12 ("Many widgets on one tab").
- Not bundled: a Product that already uses shadcn charts would ship Recharts
  twice (about 149 kB gzip each), and its version would be pinned inside the
  framework's build.
- Not a plain dependency: that would force the install on every Product, even
  one that uses only its own Widgets.
- The host must also install `react-is` at its React version (a Recharts peer).

## When to pick differently

Switch the base Widgets to **TanStack Charts** if any of these becomes true:

1. The performance ticket sets a budget for the base Widgets' chart chunk
   below about 100 kB gzip.
2. Server-rendered chart markup becomes a requirement, for example Widget data
   prefetched in a route loader, or printing and email.
3. The accessibility audit fails Recharts' `role="application"` keyboard model
   and the fix is not cheap.
4. By about mid-2027 TanStack Charts has kept its 1.x promise and gained
   maintainers beyond its author. Re-measure then.

Because the base Widgets expose no Recharts types, any of these switches stays
inside `./widgets` and needs no major version of the framework.

## Facts later tickets depend on

- **Base Widget catalog:** the props and config of the chart Widgets must not
  expose Recharts types. The package vendors its own chart container, adapted
  from shadcn's `chart.tsx` with `ad:`-prefixed classes or a Recharts theme
  object. It cannot reuse the host's copy.
- **Performance:** measured chunk sizes, about 149 kB gzip for the four chart
  types and 123 kB for a line chart alone, fetched lazily.
- **Accessibility:** still to check: Pie keyboard support, the accessible name
  of a chart with `role="application"`, and a table alternative for each
  chart Widget.
- **Reference host:** chart Placements render a skeleton on the server and
  draw on the client. Give each container a height (`aspect-*` or `min-h-*`),
  as the shadcn docs advise for Recharts v3.
- **Testing:** the React 18/19 CI matrix covers Recharts' `react-is` peer.
