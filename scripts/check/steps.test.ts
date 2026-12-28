import { readFileSync } from "node:fs";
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

  it("leaves out the steps it is told to skip, and keeps the rest in order", () => {
    expect(checkSteps(fixed, ["test:mutation"])).toEqual([
      "format:check",
      "typecheck",
      "test",
      "check:package",
      "test:e2e",
    ]);
  });

  it("throws on a step to skip that it does not have, rather than ignoring it", () => {
    expect(() => checkSteps(fixed, ["test:mutations"])).toThrow(
      "The check has no test:mutations step to skip."
    );
  });

  it("throws when a fixed step is missing, rather than skipping it", () => {
    const { "test:e2e": _, ...withoutE2e } = fixed;

    expect(() => checkSteps(withoutE2e)).toThrow(
      "package.json has no test:e2e script."
    );
  });
});

describe("checkSteps and the release gates", () => {
  it("leaves this repository's release: scripts to the release pull request (ADR 0023)", () => {
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
    const release = Object.keys(scripts).filter((name) =>
      name.startsWith("release:")
    );

    expect(release).toEqual([
      "release:nfr",
      "release:mutation",
      "release:react-matrix",
    ]);
    expect(
      checkSteps(scripts).filter((step) => release.includes(step))
    ).toEqual([]);
  });
});
