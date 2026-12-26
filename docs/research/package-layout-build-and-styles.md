# Package layout, build and style shipping

Research for issue #6, as of 2026-12-26. Each claim cites a primary source
(bracketed labels refer to the list at the end). `@scope/analytics-dashboard`
stands in for the package name, which the publishing ticket decides.

## Recommendation

1. **Layout.** One npm workspace, `packages/analytics-dashboard/`. The app
   stays at the repository root and depends on the package by name; npm links
   it. No pnpm, no Turborepo.
2. **JavaScript build.** tsdown: ESM only, `.d.ts` files, entry points `.`
   (the core) and `./widgets` (the base Widgets), peers left external. Pin
   the exact version, because tsdown is still 0.x.
3. **Styles.** Ship **one precompiled stylesheet**,
   `@scope/analytics-dashboard/styles.css`. The Tailwind CLI builds it from
   Tailwind v4 with `prefix(ad)`, using Tailwind's own layer names and a reset
   scoped to the framework's root element. Theme tokens are `--ad-*` CSS
   variables. Products are **not** asked to scan the package with `@source`.
4. **A Product without Tailwind** imports that one stylesheet and does
   nothing else. So does a Product with Tailwind.

## 1. Layout: npm workspaces

- npm declares workspaces in the root `workspaces` field and symlinks each
  into `node_modules`. When one workspace depends on another, npm "will
  detect that b is a workspace and automatically symlink it rather than
  fetching it from the registry". `-w` and `--workspaces --if-present` run
  scripts per workspace [npm-ws].
- npm has no `workspace:` protocol. Installs fail with `Unsupported URL Type
"workspace:"` [npm-4477]. Under npm, the shadcn monorepo guide's
  `"@workspace/ui": "workspace:*"` [shadcn-mono] becomes a plain version range.
- Vite treats a linked, ESM dependency as source and does not pre-bundle it
  [vite-prebundle]. In SSR, linked dependencies "are not externalized by
  default to take advantage of Vite's HMR" [vite-ssr]. The React Router host
  therefore gets HMR from the package without configuration.

**Why not the alternatives.** The repo is npm throughout (lockfile, `npm ci`,
`allowScripts`, Stryker). pnpm would only buy `workspace:*`, and Turborepo
earns its keep with many packages, not one. Moving the app into `apps/web`
would break every path in `AGENTS.md`, `.dependency-cruiser.cjs` and
`scripts/`.

```
package.json                    workspaces: ["packages/*"]
app/                            the reference host, unchanged in place
packages/analytics-dashboard/
  package.json  tsconfig.json  tsdown.config.ts  components.json
  src/index.ts                  entry point: DashboardProvider, Dashboard, contract types
  src/widgets.ts                entry point: base Widgets
  src/styles/index.css          Tailwind input for dist/styles.css
  src/lib/**                    private: shell, Layout engine, shadcn components
  tests/**                      through the entry points only
```

This follows `app/modules/README.md`: small root entry points, private
`lib/`, no barrel files.

## 2. Build tool: tsdown

- **tsdown 0.23.13** is built on Rolldown [tsdown-guide], lives in the
  `rolldown` GitHub org, and shipped four releases in December
  [tsdown-rel]. It is pre-1.0. ESM is its default output [migrate]. `.d.ts`
  output is on whenever `package.json` has `types`: through oxc when
  `isolatedDeclarations` is set, "extremely fast", and otherwise through tsc
  [tsdown-dts]. Entries can be an array, an object or a glob
  [tsdown-entry]; unbundle mode keeps one output file per source file
  [tsdown-unbundle]. It writes `exports` and runs publint [tsdown-exports],
  and accepts TypeScript `^7`, which the repo uses [tsdown-npm].
- **Vite 8 library mode** (since 2026-03-12) builds through Rolldown and emits CSS as "a single CSS file besides the
  built JS files". It does not mention `.d.ts`, so types need a plugin. Its
  docs point authors with "advanced build flows" to tsdown or Rolldown
  [vite-lib].
- **tsup 9.0.0**: "This project is not actively maintained anymore. Please
  consider using tsdown instead." [tsup]. Its one release in eleven months,
  v9.0.0 on 2026-10-14, mainly drops Node < 22.18 [tsup-9].

**Pick tsdown**: `.d.ts` with no plugin, Vite's own pointer for library
authors, and unbundled output for tree-shaking (NFR-6). Vite library mode,
on the same Rolldown core, is the cheap fallback.

**CSS stays outside tsdown.** tsdown's CSS support is "still an experimental
feature", runs on Lightning CSS, and does not mention Tailwind [tsdown-css].
The only tsdown Tailwind plugin is a third-party fork; its author says
`@tailwindcss/vite` "doesn't work with tsdown" [bosh]. Build the stylesheet
with the official Tailwind CLI instead (`@tailwindcss/cli -i … -o …`)
[tw-cli]. CopilotKit, a shipping Tailwind v4 React library, does exactly this:
`tsdown`, then `tailwindcss -i ./src/v2/styles/globals.css -o
./dist/v2/index.css -m` [cpk-pkg].

**The package's `package.json` (sketch).**

```json
{
  "type": "module",
  "sideEffects": ["**/*.css"],
  "exports": {
    ".": {
      "analytics-dashboard-source": "./src/index.ts",
      "types": "./dist/index.d.ts",
      "default": "./dist/index.js"
    },
    "./widgets": {
      "analytics-dashboard-source": "./src/widgets.ts",
      "types": "./dist/widgets.d.ts",
      "default": "./dist/widgets.js"
    },
    "./styles.css": "./dist/styles.css"
  },
  "peerDependencies": { "react": "^18 || ^19", "react-dom": "^18 || ^19" }
}
```

- `sideEffects` lets bundlers drop unused modules. CSS must be listed, or a
  side-effect-only import of it is dropped [webpack-ts].
- With `exports` set, only the listed subpaths are importable [node-pkg], so
  `src/lib/**` is private to Products as well.
- The charting library can be an optional peer, used only by `./widgets`.
  npm "will not automatically install optional peer dependencies"
  [npm-pkgjson].
- `analytics-dashboard-source` is a repo-only condition (§4). Its name must be
  unique: a generic `source` condition would also resolve other packages'
  source files.

## 3. Styles: precompiled, prefixed, layered

**A. The Product's Tailwind scans the package (`@source`).** Tailwind
documents `@source "../node_modules/@acmecorp/ui-lib"` as "especially useful
when you need to scan an external library that is built with Tailwind",
because Tailwind skips `node_modules` by default [tw-source]. Nuxt UI 4.13.3
ships `@source "./components"` inside its CSS, so the Product writes
`@import "tailwindcss"; @import "@nuxt/ui";` [nuxt-ui]. HeroUI v3
(`@heroui/styles` 3.2.9) has a peer dependency `tailwindcss >=4.0.0` and does
`@import "tailwindcss"` itself; the Product must import `tailwindcss` first
[heroui]. Both facts come from the published tarballs.

**B. A precompiled stylesheet.** CopilotKit v2 is the closest precedent:
Tailwind v4 with shadcn tokens, compiled with `@import "tailwindcss"
prefix(cpk)`, tokens scoped to `[data-copilotkit]`, and Preflight rewritten to
apply under that root only [cpk-css] [cpk-pkg]. Its published 1.93.2
stylesheet is 95 KB minified and 15.6 KB gzip, with classes such as
`.cpk\:pointer-events-auto`. An oxlint rule enforces the prefix [cpk-lint].

**C. A shadcn registry, or copied source.** shadcn "is not a component
library", and its code is "open for modification" [shadcn-intro]. A Product
holding a copy of the interface can change it, which ADR 0006 forbids.

**Pick B.**

- **It works for every Product.** Option A makes Tailwind v4 a requirement on
  every Product.
- **It is immune to a Product's theme.** Under option A, the framework's
  classes are generated against the Product's theme. A Product that
  redefines `--spacing`, resets colours with `--*: initial` (both supported
  [tw-theme]), or sets its own `prefix()` restyles the framework, or stops
  its classes being generated at all. That breaks ADR 0006's single,
  decided interface.
- **One artifact**, tested once.
- **The cost** is duplicate bytes in a Product that also uses Tailwind:
  about 15 KB gzip at CopilotKit's scale. The performance ticket should
  measure it.

**Building B.** `src/styles/index.css`, built with `@tailwindcss/cli
--minify`:

```css
@layer theme, base, components, utilities;
@import "tailwindcss/theme.css" layer(theme) prefix(ad);
@import "tailwindcss/utilities.css" layer(utilities) prefix(ad) source(none);
@source "../";
@layer base {
  /* scoped reset instead of tailwindcss/preflight.css */
  :where([data-ad-root]),
  :where([data-ad-root]) * {
    box-sizing: border-box;
    border: 0 solid;
    margin: 0;
    padding: 0;
  }
}
```

- **Prefix.** `prefix(ad)` prefixes "all Tailwind-generated classes and CSS
  variables": `ad:text-red-500` reads `--ad-color-red-500`
  [tw-utility-classes]. That lands exactly on PRD §9's `--ad-*` scope, and
  the framework's classes cannot collide with a Product's. The prefix comes
  before every variant (`ad:hover:…`), which CopilotKit enforces with a lint
  rule [cpk-lint].
- **No global Preflight.** Tailwind documents importing `theme.css` and
  `utilities.css` without `preflight.css`, with `prefix()` and `source()` on
  each import [tw-preflight]. A library that shipped a global reset would
  restyle the Product's page.
- **Keep Tailwind's layer names.** Declaring an existing layer again appends
  rules to it "and the layer order will not be changed" [mdn-layer]. In a
  Tailwind Product, the framework's `base` and `utilities` merge into the
  Product's own layers. A Product's Widget inside the framework's root still
  beats the scoped reset, because `base` is the lowest layer. The catch:
  "Styles that are not defined in a layer always override styles declared in
  named and anonymous layers" [mdn-layer]. A Product's unlayered element rules
  (`button {…}`, `h2 {…}`) override the framework's utilities. The reference
  host should test this, and the docs should state it.
- **shadcn in the package.** The package gets its own `components.json`, as
  `packages/ui` does in the shadcn monorepo guide [shadcn-mono], with
  `tailwind.prefix: "ad"` [shadcn-json]. For Tailwind v4 the CLI writes the
  prefix as `ad:flex` [shadcn-prefix]. The CLI's `-c`/`--cwd` flag targets the
  package [shadcn-cli]. Components go in `src/lib/`, are never exported, and
  use aliases inside the package (`~` means `app/` here). `cn()` needs tailwind-merge's `prefix` option [twmerge].
- **Dependencies' class strings get no CSS.** The build generates only `ad:`
  classes, so a dependency that renders raw Tailwind classes is unstyled.
  CopilotKit hit this (#3330) and patched it with `@apply` [cpk-css]. The
  charting pick must be checked for it.
- **Browsers.** The output needs Safari 16.4, Chrome 111 and Firefox 128
  [tw-compat]. Products inherit that baseline.

**What a Product does.**

- **Any Product, with or without Tailwind:**
  `import "@scope/analytics-dashboard/styles.css"` once, or a `<link>`. It
  needs no Tailwind, PostCSS, `@source` or plugin. It themes by setting the
  documented `--ad-*` variables on an ancestor element, or through the PRD's
  `theme` prop. Its own Widgets use whatever styling it already has, and can
  read `--ad-*` variables to match.
- **A Product on Tailwind v4:** the same. Importing `tailwindcss` first keeps
  the layer order declared in one place, as HeroUI advises [heroui]. The
  prefixes differ, so nothing collides.
- **A Product on Sass, CSS Modules or Tailwind v3:** the same; its toolchain
  never compiles the file.

## 4. Fitting the repo's tooling

**In this repo, the package resolves to source.** The pre-commit hook runs
`typecheck`, `lint:boundaries` and `lint:modules` within a three-second budget
(`scripts/pre-commit.sh`), so type-checking cannot wait for a build. The
`analytics-dashboard-source` condition maps each entry point to `src/`, and is
turned on only here:

- in `tsconfig.json` through `customConditions`, which is valid under the
  repo's `moduleResolution: "bundler"` [ts-cc];
- in `vite.config.ts` and `vitest.config.ts` through `resolve.conditions`,
  next to Vite's defaults [vite-cond] (the spike must confirm that SSR
  resolves the same way);
- in `.dependency-cruiser.cjs` through
  `enhancedResolveOptions.conditionNames` [dc-options].

A Product never sets the condition and gets `dist/`; the import specifier
is the same either way (ADR 0005). CI proves the built artifact separately.

**dependency-cruiser.** Make the command `depcruise app packages`, and add
three rules:

1. **`package-never-imports-app`:** from `^packages/` to `^app/`. This
   enforces ADR 0005.
2. **`host-uses-package-name`:** from `^app/` to `^packages/`, with
   `dependencyTypesNot: ["aliased-workspace"]`. dependency-cruiser types an
   import through a workspace as `aliased-workspace` [dc-rules], so the
   package name passes and relative or deep paths fail.
3. **The deep-module rules extended to the package:** `packages/*/src/lib/`
   is private to its package, and `tests/` reaches only the entry points.

**Vitest.** Add `projects` to `vitest.config.ts`: each folder becomes a
project with its own environment, such as jsdom for components
[vitest-proj]. Keep the `.claude/**` and `.stryker-tmp/**` exclusions.
`npm run test` stays one command.

**Stryker.** Add `packages/analytics-dashboard/src/` to `TESTED_ROOTS` in
`scripts/mutate-diff.ts`, which today is `["app/modules/"]`. With
`related: false` and `coverageAnalysis: "off"`, the full suite already runs
for each mutant.

**Typecheck.** The root `tsconfig.json` includes `**/*`, with
`vite/client` types and the `~/*` alias. Exclude `packages/*` from it. Give the
package its own tsconfig: `isolatedDeclarations` for tsdown's fast path
[tsdown-dts], no `vite/client`, no `~`. `npm run typecheck` then runs both
configs, incrementally.

**Other scripts and ignores.**

- Extend `scripts/check-module-tests.js` so that `packages/*/tests/` must
  hold a test.
- The root `.gitignore` entry `/dist/` is anchored to the root, so add
  `packages/*/dist/`. Add the same to oxlint's `ignorePatterns` and Biome's
  `files.includes`.
- Add `lint-rules/require-ad-prefix.js` to `jsPlugins` in `.oxlintrc.json`:
  every class under `packages/**` starts with `ad:` [cpk-lint].

**The host's own Tailwind.** Tailwind scans every file outside `.gitignore`
and `node_modules` [tw-source]. Add `@source not "../packages";` to
`app/app.css`, so the host behaves as a Product does. The host keeps its
unprefixed shadcn setup for its own screens.

**CI.** `npm ci` already installs workspaces. Add three steps to
`npm run check`:

1. `npm run build -w @scope/analytics-dashboard`.
2. publint and attw on the result: tsdown has options for both
   [tsdown-exports] [tsdown-npm].
3. A host build with the source condition off, so the reference host runs on
   `dist/` as a Product would.

## 5. What later tickets depend on

**Theming (#10).**

- Under `prefix(ad)`, Tailwind's theme tokens become `--ad-*` automatically:
  `--ad-color-*`, `--ad-radius-*` [tw-utility-classes].
- shadcn's semantic tokens (`--background`, `--primary`) are hand-written and
  are not prefixed. Name them `--ad-background` and so on, and define them on
  `[data-ad-root]`, not `:root`, or they collide with a shadcn Product's own.
  CopilotKit scopes the same tokens to its root [cpk-css].
- Tailwind emits only the theme variables something uses. If `--ad-*` is a
  public contract that Widgets read, emit it with `theme(static)` [tw-theme]
  [tw-preflight].
- Put the defaults at zero specificity (`:where([data-ad-root])`), so a
  Product's override wins without `!important`.
- **Open:** should `--ad-*` fall back to a shadcn Product's variables
  (`var(--primary, …)`) to inherit its theme? Which dark-mode signal applies:
  a `.dark` class (the host uses `@custom-variant dark (&:is(.dark *))`),
  `prefers-color-scheme`, or a prop? How is PRD §12's "CI lint for missing
  tokens" written?

**Other tickets.**

- **Charting:** the library must take its colours from CSS variables, and
  must not need its own Tailwind classes compiled (#3330 above). It is an
  optional peer behind `./widgets`.
- **Publishing:** strip or keep `analytics-dashboard-source` in the published
  manifest, since it points at `src/`. Also the scope and the name.
- **Widget contract:** does the package export any primitive, such as a card
  frame, for Product Widgets, or only `--ad-*` variables?

## When I'd pick differently

- **`@source` scanning**, if every Product is guaranteed to be on Tailwind v4,
  the duplicated CSS turns out to matter, and Products are trusted not to
  change the theme scales. ADR 0006 declines that trust.
- **Vite library mode**, if tsdown breaks between 0.x releases. It runs the
  same Rolldown core, so the switch is cheap.
- **The CSS build inside tsdown**, once its CSS support leaves experimental
  status and handles Tailwind.
- **pnpm or Turborepo**, if the repo grows to several published packages.

## Sources

Versions and dates: npm registry. HeroUI, Nuxt UI and CopilotKit details:
their tarballs, inspected 2026-12-26.

- npm-ws: https://docs.npmjs.com/cli/v11/using-npm/workspaces
- npm-pkgjson: https://docs.npmjs.com/cli/v11/configuring-npm/package-json
- npm-4477: https://github.com/npm/cli/issues/4477
- vite-lib: https://vite.dev/guide/build.html#library-mode
- vite-prebundle: https://vite.dev/guide/dep-pre-bundling.html
- vite-ssr: https://vite.dev/guide/ssr.html
- vite-cond: https://vite.dev/config/shared-options.html#resolve-conditions
- tsdown-guide: https://tsdown.dev/guide/
- tsdown-rel: https://github.com/rolldown/tsdown/releases
- tsdown-dts: https://tsdown.dev/options/dts
- tsdown-entry: https://tsdown.dev/options/entry
- tsdown-unbundle: https://tsdown.dev/options/unbundle
- tsdown-css: https://tsdown.dev/options/css
- tsdown-exports: https://tsdown.dev/options/package-exports
- tsdown-npm: https://www.npmjs.com/package/tsdown
- migrate: https://tsdown.dev/guide/migrate-from-tsup
- tsup: https://github.com/egoist/tsup
- tsup-9: https://github.com/egoist/tsup/releases/tag/v9.0.0
- bosh: https://dev.to/boshcode/build-a-react-tailwindcss-component-library-with-tsdown-1mg7
- tw-source: https://tailwindcss.com/docs/detecting-classes-in-source-files
- tw-theme: https://tailwindcss.com/docs/theme
- tw-utility-classes: https://tailwindcss.com/docs/styling-with-utility-classes
- tw-preflight: https://tailwindcss.com/docs/preflight
- tw-compat: https://tailwindcss.com/docs/compatibility
- tw-cli: https://tailwindcss.com/docs/installation/tailwind-cli
- mdn-layer: https://developer.mozilla.org/en-US/docs/Web/CSS/@layer
- shadcn-intro: https://ui.shadcn.com/docs
- shadcn-mono: https://ui.shadcn.com/docs/monorepo
- shadcn-json: https://ui.shadcn.com/docs/components-json
- shadcn-cli: https://ui.shadcn.com/docs/cli
- shadcn-prefix: https://github.com/shadcn-ui/ui/blob/main/packages/registry/src/transformers/transform-tw-prefix.ts
- twmerge: https://github.com/dcastil/tailwind-merge/blob/main/packages/tailwind-merge/docs/configuration.md
- cpk-css: https://github.com/CopilotKit/CopilotKit/blob/main/packages/react-core/src/v2/styles/globals.css
- cpk-pkg: https://github.com/CopilotKit/CopilotKit/blob/main/packages/react-core/package.json
- cpk-lint: https://github.com/CopilotKit/CopilotKit/blob/main/packages/react-ui/oxlint-rules/require-cpk-prefix.mjs
- nuxt-ui: https://ui.nuxt.com/docs/getting-started/installation/vue
- heroui: https://www.heroui.com/docs/react/getting-started/quick-start
- webpack-ts: https://webpack.js.org/guides/tree-shaking/
- node-pkg: https://nodejs.org/api/packages.html
- ts-cc: https://www.typescriptlang.org/tsconfig/#customConditions
- dc-rules: https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md
- dc-options: https://github.com/sverweij/dependency-cruiser/blob/main/doc/options-reference.md
- vitest-proj: https://vitest.dev/guide/projects
