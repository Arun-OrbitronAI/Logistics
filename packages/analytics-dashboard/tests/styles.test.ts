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

  it("declares no --ad-* variable but the public tokens (ADR 0011)", () => {
    const tokens = new Set(
      [
        ...(css.match(/:where\(:root\)\{[^}]*\}/)?.[0] ?? "").matchAll(
          /(--ad-[\w-]+):/g
        ),
      ].map(([, name]) => name)
    );
    const declared = [...css.matchAll(/(--ad-[\w-]+):/g)].map(
      ([, name]) => name
    );

    expect(tokens.size).toBeGreaterThan(0);
    expect(declared.filter((name) => !tokens.has(name))).toEqual([]);
  });

  it("lays out 1 column, then 2, 3 and 4 as the container widens", () => {
    expect(css).toContain(".ad-layout{grid-template-columns:minmax(0,1fr);");
    const steps = [
      ...css.matchAll(
        /@container \(min-width:(\d+)rem\)\{\.ad-layout\{grid-template-columns:repeat\((\d),/g
      ),
    ].map(([, width, columns]) => [Number(width), Number(columns)]);

    expect(steps).toEqual([
      [36, 2],
      [54, 3],
      [72, 4],
    ]);
  });
});
