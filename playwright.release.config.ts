import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// The release pull request's throttled NFR-1 run (`npm run release:nfr`,
// ADR 0023): the same built host and seeded database as the smoke test, its
// own test directory, and no retry, since a retry would hide a slow run.
export default defineConfig({
  ...base,
  testDir: "e2e-release",
  retries: 0,
});
