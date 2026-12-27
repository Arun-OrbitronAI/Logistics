import { defineConfig, devices } from "@playwright/test";

// The smoke test of the reference host, run by `npm run test:e2e` and so by
// `npm run check` on every pull request. It seeds its own database file, so
// it never touches the one `npm run dev` uses.
const PORT = 5179;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run db:seed && npm run dev -- --port ${PORT} --strictPort`,
    env: { DATABASE_PATH: "e2e.db" },
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
