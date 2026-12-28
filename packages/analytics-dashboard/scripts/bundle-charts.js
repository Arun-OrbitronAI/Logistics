// @ts-check
// Run after `npm run build`, before `size-limit`. Checks that the entries load
// Recharts only through a chart chunk they import lazily, and that no type the
// package declares comes from Recharts (ticket #42), then bundles those
// chunks with Recharts into `.size/`, as a Product's production build would,
// so the chart chunk's budget measures what a chart Widget really costs
// (spec #26, Performance).
import { readdirSync, readFileSync } from "node:fs";
import { build } from "tsdown";

const ENTRIES = ["dist/index.js", "dist/widgets.js"];
const STATIC_IMPORT =
  /\b(?:from|import)\s*["'](recharts[^"']*|\.\/chart-[^"']*)["']/g;
const LAZY_CHART = /\bimport\(\s*["']\.\/(chart-[^"']+\.js)["']\s*\)/g;

const problems = [];
const charts = new Set();
for (const entry of ENTRIES) {
  const code = readFileSync(entry, "utf8");
  for (const [, imported] of code.matchAll(STATIC_IMPORT)) {
    problems.push(`${entry} imports ${imported} up front, not lazily`);
  }
  for (const [, chunk] of code.matchAll(LAZY_CHART)) charts.add(chunk);
}
for (const types of readdirSync("dist").filter((file) =>
  file.endsWith(".d.ts")
)) {
  if (/\brecharts\b/.test(readFileSync(`dist/${types}`, "utf8"))) {
    problems.push(`dist/${types} names Recharts in the package's interface`);
  }
}
if (charts.size === 0) problems.push("dist/widgets.js loads no chart chunk");
if (problems.length > 0) {
  console.error(`Chart chunk check failed:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}

await build({
  config: false,
  entry: [...charts].map((chunk) => `dist/${chunk}`),
  outDir: ".size",
  format: "esm",
  platform: "browser",
  minify: true,
  dts: false,
  clean: true,
  logLevel: "warn",
  env: { NODE_ENV: "production" },
  deps: {
    alwaysBundle: [/^recharts(\/|$)/],
    // The core is on the page before any chart is, and has its own budget.
    neverBundle: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "@arun-orbitronai/analytics-dashboard",
    ],
  },
});
console.log(
  `Bundled ${charts.size} chart chunks with Recharts into .size/ for size-limit`
);
