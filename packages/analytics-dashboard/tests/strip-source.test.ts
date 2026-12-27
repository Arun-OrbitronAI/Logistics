import { describe, expect, it } from "vitest";
import { stripSourceCondition } from "../scripts/strip-source";

describe("stripSourceCondition", () => {
  it("removes the source condition from every export, at any depth", () => {
    const exports = {
      ".": {
        source: "./src/index.ts",
        types: "./dist/index.d.ts",
        default: "./dist/index.js",
      },
      "./styles.css": {
        source: "./src/styles.css",
        default: "./dist/styles.css",
      },
      "./nested": { node: { source: "./src/a.ts", default: "./dist/a.js" } },
      "./either": [{ source: "./src/b.ts" }, "./dist/b.js"],
      "./package.json": "./package.json",
    };

    expect(stripSourceCondition(exports)).toEqual({
      ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
      "./styles.css": { default: "./dist/styles.css" },
      "./nested": { node: { default: "./dist/a.js" } },
      "./either": [{}, "./dist/b.js"],
      "./package.json": "./package.json",
    });
  });

  it("keeps an export map that is a single path", () => {
    expect(stripSourceCondition("./dist/index.js")).toBe("./dist/index.js");
    expect(stripSourceCondition(null)).toBeNull();
  });
});
