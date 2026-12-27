// @vitest-environment node
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

// The stylesheet as the build ships it: Tailwind's CLI with --minify, which
// drops any selector the browser would reject.
let css = "";
beforeAll(() => {
  css = execFileSync(
    "npx",
    ["tailwindcss", "-i", "src/styles.css", "--minify"],
    {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }
  );
}, 30_000);

describe("styles.css", () => {
  it("resets the pseudo-elements inside the framework root", () => {
    expect(css).toContain(":where(.ad-root,.ad-root *):before");
    expect(css).toContain(":where(.ad-root,.ad-root *):after");
  });
});
