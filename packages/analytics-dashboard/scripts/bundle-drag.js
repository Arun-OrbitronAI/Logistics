// @ts-check
// Run after `npm run build` and `scripts/bundle-charts.js`, before
// `size-limit`. Checks that the core loads dnd-kit only through the drag
// chunk it imports lazily, in Edit mode, then minifies that chunk into
// `.size/drag/`, as a Product's production build would, so its budget
// measures what entering Edit mode really costs (spec #26, Performance).
import { readFileSync } from "node:fs";
import { build } from "tsdown";

const CORE = "dist/index.js";
const code = readFileSync(CORE, "utf8");
const problems = [];
const STATIC_IMPORT =
  /\b(?:from|import)\s*["'](@dnd-kit[^"']*|\.\/drag-[^"']*)["']/g;
for (const [, imported] of code.matchAll(STATIC_IMPORT)) {
  problems.push(`${CORE} imports ${imported} up front, not lazily`);
}
const chunks = [
  ...code.matchAll(/\bimport\(\s*["']\.\/(drag-[^"']+\.js)["']\s*\)/g),
].map(([, chunk]) => chunk);
if (chunks.length !== 1) {
  problems.push(`${CORE} loads ${chunks.length} drag chunks, not one`);
}
if (problems.length > 0) {
  console.error(`Drag chunk check failed:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}

await build({
  config: false,
  entry: chunks.map((chunk) => `dist/${chunk}`),
  outDir: ".size/drag",
  format: "esm",
  platform: "browser",
  minify: true,
  dts: false,
  clean: true,
  logLevel: "warn",
  env: { NODE_ENV: "production" },
  deps: { neverBundle: ["react", "react-dom", "react/jsx-runtime"] },
});
console.log(`Minified the drag chunk into .size/drag/ for size-limit`);
