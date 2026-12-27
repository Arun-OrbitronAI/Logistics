// Gzip budgets for the built package, run by `npm run check` (spec #26,
// Performance). The chart chunk is budgeted once the chart Base Widgets
// produce it.
import { existsSync, readdirSync } from "node:fs";

const chartChunks = existsSync("dist")
  ? readdirSync("dist").filter((file) => /^chart.*\.js$/.test(file))
  : [];

export default [
  { name: "core", path: "dist/index.js", limit: "45 KB", gzip: true },
  { name: "styles.css", path: "dist/styles.css", limit: "15 KB", gzip: true },
  {
    name: "widgets, without charts",
    path: "dist/widgets.js",
    limit: "15 KB",
    gzip: true,
  },
  ...(chartChunks.length > 0
    ? [
        {
          name: "chart chunk",
          path: chartChunks.map((file) => `dist/${file}`),
          limit: "160 KB",
          gzip: true,
        },
      ]
    : []),
];
