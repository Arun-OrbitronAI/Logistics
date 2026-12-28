import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// The release pull request's throttled NFR-1 run (`npm run release:nfr`,
// ADR 0023): the same built host and seeded database as the smoke test, its
// own test directory, and no retry, since a retry would hide a slow run. The
// HTML report in `reports/nfr-1/` shows the measured times, which the
// console reporters leave out, so a passing release shows its margin.
export default defineConfig({
  ...base,
  testDir: "e2e-release",
  retries: 0,
  reporter: [
    [process.env.CI ? "github" : "list"],
    ["html", { open: "never", outputFolder: "reports/nfr-1" }],
  ],
});
