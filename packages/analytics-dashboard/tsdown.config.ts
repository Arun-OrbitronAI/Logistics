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
});
