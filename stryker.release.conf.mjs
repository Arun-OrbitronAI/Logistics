// @ts-check
//
// The release pull request's mutation gate (`npm run release:mutation`,
// ADR 0023): every line of the logic modules, not the diff, and a score of
// at least 80% to pass. `stryker.conf.mjs` stays the diff run of every pull
// request, where every mutant must die.
import base from "./stryker.conf.mjs";

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  ...base,
  // The logic modules: every TypeScript file, not a component, in the
  // package's `src/` and in `app/modules/`. Components (`.tsx`) are tested
  // through `<Dashboard>` and the host's pages, where a mutant mostly changes
  // markup the axe and Playwright runs cover.
  mutate: [
    "packages/analytics-dashboard/src/**/*.ts",
    "app/modules/**/*.ts",
    "!**/tests/**",
    "!**/*.test.ts",
  ],
  thresholds: { high: 90, low: 80, break: 80 },
  // The diff run starts the full suite for each mutant (see
  // `stryker.conf.mjs`), affordable for a few mutants. A full run has over a
  // thousand, so here Stryker records which tests cover each mutant during
  // the dry run and starts only those. That recording does not need the
  // "related" search `stryker.conf.mjs` turns off.
  coverageAnalysis: "perTest",
  // A release is judged from scratch, never from a cache of an older run.
  incremental: false,
  reporters: ["clear-text", "progress", "html", "json"],
};

export default config;
