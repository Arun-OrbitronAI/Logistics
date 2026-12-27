import { describe, expect, it } from "vitest";
import { checkSteps } from "./steps";

const fixed = {
  "format:check": "",
  typecheck: "",
  test: "",
  "test:mutation": "",
  "check:package": "",
  "test:e2e": "",
};

describe("checkSteps", () => {
  it("runs formatting and the typecheck first, and the browser test last", () => {
    expect(checkSteps(fixed)).toEqual([
      "format:check",
      "typecheck",
      "test",
      "test:mutation",
      "check:package",
      "test:e2e",
    ]);
  });

  it("runs every lint: and check: script between the typecheck and the tests, in package.json order", () => {
    const scripts = {
      dev: "",
      "lint:oxlint": "",
      ...fixed,
      "check:migrations": "",
      "lint:semgrep": "",
      "test:watch": "",
      format: "",
    };

    expect(checkSteps(scripts)).toEqual([
      "format:check",
      "typecheck",
      "lint:oxlint",
      "check:migrations",
      "lint:semgrep",
      "test",
      "test:mutation",
      "check:package",
      "test:e2e",
    ]);
  });

  it("throws when a fixed step is missing, rather than skipping it", () => {
    const { "test:e2e": _, ...withoutE2e } = fixed;

    expect(() => checkSteps(withoutE2e)).toThrow(
      "package.json has no test:e2e script."
    );
  });
});
