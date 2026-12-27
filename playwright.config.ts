import { defineConfig, devices } from "@playwright/test";

// The smoke test of the reference host, run by `npm run test:e2e` and so by
// `npm run check` on every pull request. It runs against the built host, as
// `npm run start` serves it in production, not the dev server. It seeds its
// own database file, so it never touches the one `npm run dev` uses.
const PORT = 5179;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run db:seed && npm run build && npm run start",
    env: {
      DATABASE_PATH: "e2e.db",
      PORT: String(PORT),
      // Production refuses to start without a session secret. This one signs
      // only the test run's own cookies.
      SESSION_SECRET: "e2e-only-session-secret",
    },
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
