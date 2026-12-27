// Gzip budgets for the built package, run by `npm run check` (spec #26,
// Performance). The chart chunk is budgeted once the chart Base Widgets
// produce it.
import { existsSync, readdirSync } from "node:fs";

const ENTRIES = ["index.js", "widgets.js"];
const chunks = existsSync("dist")
  ? readdirSync("dist").filter(
      (file) => file.endsWith(".js") && !ENTRIES.includes(file)
    )
  : [];
const chartChunks = chunks.filter((file) => file.startsWith("chart"));

// A chunk no budget covers would ship unmeasured: fail rather than skip it.
const unbudgeted = chunks.filter((file) => !chartChunks.includes(file));
if (unbudgeted.length > 0) {
  throw new Error(
    `No size budget covers dist/${unbudgeted.join(", dist/")}: name the chart chunk chart*.js, or budget the chunk here.`
  );
}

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
