// Gzip budgets for the built package, run by `npm run check` (spec #26,
// Performance). The chart chunk is measured as `scripts/bundle-charts.js`
// leaves it in `.size/`: every chart chunk bundled with Recharts, the cost a
// Product pays once it shows a chart. The drag chunk, dnd-kit bundled in, is
// measured minified as `scripts/bundle-drag.js` leaves it in `.size/drag/`:
// the cost a Product pays once the User enters Edit mode.
import { existsSync, readdirSync } from "node:fs";

const ENTRIES = ["index.js", "widgets.js"];
const chunks = existsSync("dist")
  ? readdirSync("dist").filter(
      (file) => file.endsWith(".js") && !ENTRIES.includes(file)
    )
  : [];
const chartChunks = chunks.filter((file) => file.startsWith("chart"));
const dragChunks = chunks.filter((file) => file.startsWith("drag-"));

// A chunk no budget covers would ship unmeasured: fail rather than skip it.
const unbudgeted = chunks.filter(
  (file) => !chartChunks.includes(file) && !dragChunks.includes(file)
);
if (unbudgeted.length > 0) {
  throw new Error(
    `No size budget covers dist/${unbudgeted.join(", dist/")}: name the chart chunk chart*.js, the drag chunk drag-*.js, or budget the chunk here.`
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
  {
    name: "chart chunk, with Recharts",
    path: ".size/*.js",
    limit: "160 KB",
    gzip: true,
  },
  {
    name: "drag chunk, with dnd-kit",
    path: ".size/drag/*.js",
    limit: "40 KB",
    gzip: true,
  },
];
