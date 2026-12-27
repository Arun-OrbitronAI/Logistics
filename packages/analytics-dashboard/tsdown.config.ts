import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { index: "src/index.ts", widgets: "src/widgets.ts" },
  format: "esm",
  platform: "neutral",
  dts: true,
  sourcemap: false,
  clean: true,
  // `./widgets` imports `defineWidget` through the package's own name, so it
  // shares the core's registry instead of bundling a second copy of it.
  external: ["@arun-orbitronai/analytics-dashboard"],
  // dnd-kit is pinned and bundled (ADR 0019); no other package from
  // node_modules may slip in.
  deps: { onlyBundle: [/^@dnd-kit\//, "@preact/signals-core", "tslib"] },
  // Some of dnd-kit's packages name their entry only in `module` and `main`,
  // which the neutral platform does not read by default.
  inputOptions: { resolve: { mainFields: ["module", "main"] } },
});
