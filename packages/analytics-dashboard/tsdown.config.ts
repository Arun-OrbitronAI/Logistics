import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { index: "src/index.ts", widgets: "src/widgets.ts" },
  format: "esm",
  platform: "neutral",
  dts: true,
  sourcemap: false,
  clean: true,
});
