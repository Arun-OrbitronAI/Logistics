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
];

export default defineConfig({
  test: {
    globals: true,
    projects: [
      {
        plugins: [tsconfigPaths()],
        test: {
          name: "app",
          globals: true,
          exclude: [...exclude, "packages/**"],
        },
      },
      {
        // The framework is tested as a Product sees it: through its package
        // name, resolved to `src/` by the `source` condition, in jsdom.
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
