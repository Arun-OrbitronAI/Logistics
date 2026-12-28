import { defineConfig, configDefaults } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

const exclude = [
  ...configDefaults.exclude,
  ".claude/**",
  // Stryker copies the project into `.stryker-tmp` for each run. If a run
  // stops early, the directory stays. Without this pattern, `npm run test`
  // then finds each test two times and gives a count that is twice the
  // correct value. Stryker is not affected: in the sandbox, the copy is
  // the root, so no path contains this directory name.
  "**/.stryker-tmp/**",
  // Playwright's tests, run by `npm run test:e2e`.
  "e2e/**",
  // The release pull request's throttled run, by `npm run release:nfr`.
  "e2e-release/**",
];

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [tsconfigPaths()],
        // The host's tests import the package by name too (ADR 0012).
        resolve: { conditions: ["source"] },
        ssr: { resolve: { conditions: ["source"] } },
        test: {
          name: "app",
          globals: true,
          exclude: [...exclude, "packages/**"],
        },
      },
      {
        // Tested through its package name, resolved to `src/` (ADR 0012).
        resolve: { conditions: ["source"] },
        test: {
          name: "analytics-dashboard",
          globals: true,
          root: "packages/analytics-dashboard",
          environment: "jsdom",
          exclude,
        },
      },
    ],
  },
});
