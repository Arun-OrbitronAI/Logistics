import { describe, expect, it } from "vitest";
import {
  buildManifest,
  changedFiles,
  changedPaths,
  commitMessage,
  isAcceptanceCommit,
  isAcceptanceTest,
  isPlaywrightTest,
  manifestPath,
  parseManifest,
  notFailingInPlaywright,
  notFailingInVitest,
  protectedPaths,
  sha256,
  ticketTitle,
  violations,
} from "./protect";

const TEST = "packages/analytics-dashboard/src/tabs.acceptance.test.tsx";
const manifest = buildManifest(55, [{ path: TEST, content: "it('x')" }]);

describe("the manifest", () => {
  it("lives in one file per ticket", () => {
    expect(manifestPath(55)).toBe(".sandcastle/acceptance/ticket-55.json");
  });

  it("records each test's hash, and reads back as written", () => {
    expect(manifest).toEqual({
      ticket: 55,
      files: [{ path: TEST, sha256: sha256("it('x')") }],
    });
    expect(parseManifest(JSON.stringify(manifest))).toEqual(manifest);
  });

  it("refuses a manifest with no tests", () => {
    expect(() => parseManifest('{"ticket":55,"files":[]}')).toThrow();
  });

  it("finds a test that changed or went missing, and passes one that did not", () => {
    expect(changedFiles(manifest, () => "it('x')")).toEqual([]);
    expect(changedFiles(manifest, () => "it('y')")).toEqual([TEST]);
    expect(changedFiles(manifest, () => undefined)).toEqual([TEST]);
  });
});

describe("the seams", () => {
  it.each([
    TEST,
    "packages/analytics-dashboard/src/document/save.acceptance.test.ts",
    "app/modules/dashboards/tests/layout.acceptance.test.ts",
    "e2e/tabs.acceptance.spec.ts",
  ])("takes %s", (path) => {
    expect(isAcceptanceTest(path)).toBe(true);
  });

  it.each([
    "packages/analytics-dashboard/src/dashboard.tsx",
    "packages/analytics-dashboard/src/tabs.test.tsx",
    "e2e/dashboard.spec.ts",
    "vitest.config.ts",
    "x/e2e/tabs.acceptance.spec.ts",
  ])("refuses %s", (path) => {
    expect(isAcceptanceTest(path)).toBe(false);
  });

  it("runs only e2e/ in Playwright", () => {
    expect(isPlaywrightTest("e2e/tabs.acceptance.spec.ts")).toBe(true);
    expect(isPlaywrightTest(TEST)).toBe(false);
  });
});

describe("the acceptance commit", () => {
  it("carries the trailer that marks it", () => {
    const message = commitMessage(55, "Write the tests");
    expect(message).toBe(
      "Write the acceptance tests for #55: Write the tests\n\nAcceptance-Tests: #55\n"
    );
    expect(isAcceptanceCommit(message)).toBe(true);
  });

  it("is not any commit that mentions the words", () => {
    expect(isAcceptanceCommit("Fix it\n\nAcceptance-Tests: 55")).toBe(false);
    expect(isAcceptanceCommit("Fix it, see Acceptance-Tests: #55")).toBe(false);
  });
});

describe("violations", () => {
  const paths = protectedPaths([manifest]);
  const acceptance = {
    sha: "a1",
    message: commitMessage(55, "t"),
    files: [TEST, manifestPath(55)],
  };
  const implement = (files: string[], sha = "b2") => ({
    sha,
    message: "Build the tabs\n\nMore.",
    files,
  });

  it("lets the acceptance step's own commits at the start touch the tests", () => {
    expect(violations([acceptance], paths)).toEqual([]);
    expect(violations([acceptance, implement(["src/a.ts"])], paths)).toEqual(
      []
    );
  });

  it("fails an implement commit that changes a test", () => {
    expect(
      violations([acceptance, implement(["src/a.ts", TEST])], paths)
    ).toEqual([{ sha: "b2", subject: "Build the tabs", files: [TEST] }]);
  });

  it("fails a commit that touches a manifest, even one it adds", () => {
    expect(
      violations([implement([".sandcastle/acceptance/ticket-9.json"])], paths)
    ).toEqual([
      {
        sha: "b2",
        subject: "Build the tabs",
        files: [".sandcastle/acceptance/ticket-9.json"],
      },
    ]);
  });

  it("gives no pass to a trailer that comes after another commit", () => {
    const forged = { ...acceptance, sha: "c3" };
    expect(
      violations([acceptance, implement(["src/a.ts"]), forged], paths)
    ).toEqual([
      {
        sha: "c3",
        subject: forged.message.split("\n")[0],
        files: forged.files,
      },
    ]);
  });
});

describe("red before green", () => {
  it("lists the Vitest tests that did not fail, and counts a file that failed to load as failing", () => {
    const report = {
      testResults: [
        { name: "/repo/a.acceptance.test.ts", assertionResults: [] },
        {
          name: "/repo/b.acceptance.test.ts",
          assertionResults: [
            { fullName: "adds a Tab", status: "passed" },
            { fullName: "renames a Tab", status: "skipped" },
            { fullName: "moves a Widget", status: "failed" },
          ],
        },
      ],
    };
    expect(
      notFailingInVitest(report, [
        "a.acceptance.test.ts",
        "b.acceptance.test.ts",
      ])
    ).toEqual(["adds a Tab (passed)", "renames a Tab (skipped)"]);
  });

  it("lists a file Vitest did not run, since a test that never runs is not red", () => {
    const report = {
      testResults: [
        {
          name: "/repo/b.acceptance.test.ts",
          assertionResults: [{ fullName: "moves a Widget", status: "failed" }],
        },
      ],
    };
    expect(
      notFailingInVitest(report, [
        "a.acceptance.test.ts",
        "b.acceptance.test.ts",
      ])
    ).toEqual(["a.acceptance.test.ts (not run)"]);
    expect(
      notFailingInVitest({ testResults: [] }, ["b.acceptance.test.ts"])
    ).toEqual(["b.acceptance.test.ts (not run)"]);
    expect(
      notFailingInVitest(
        {
          testResults: [
            { name: "/repo/xb.acceptance.test.ts", assertionResults: [] },
          ],
        },
        ["b.acceptance.test.ts"]
      )
    ).toEqual(["b.acceptance.test.ts (not run)"]);
  });

  it("says why a Playwright report is not red", () => {
    expect(
      notFailingInPlaywright({
        stats: { expected: 2, unexpected: 5, flaky: 1, skipped: 4 },
      })
    ).toEqual(["7 tests passed, were flaky or were skipped"]);
    expect(
      notFailingInPlaywright({
        stats: { expected: 0, unexpected: 3, flaky: 0, skipped: 0 },
      })
    ).toEqual([]);
    expect(
      notFailingInPlaywright({
        stats: { expected: 0, unexpected: 0, flaky: 0, skipped: 0 },
      })
    ).toEqual(["no test ran"]);
    expect(() => notFailingInPlaywright({ stats: { expected: 0 } })).toThrow();
  });
});

describe("the step's inputs", () => {
  it("reads the paths from git status, with both paths of a rename", () => {
    expect(
      changedPaths(
        "?? e2e/tabs.acceptance.spec.ts\0 M app/a b.ts\0R  e2e/new.acceptance.spec.ts\0app/old.ts\0C  x.ts\0y.ts\0"
      )
    ).toEqual([
      "e2e/tabs.acceptance.spec.ts",
      "app/a b.ts",
      "e2e/new.acceptance.spec.ts",
      "app/old.ts",
      "x.ts",
      "y.ts",
    ]);
    expect(changedPaths("")).toEqual([]);
  });

  it("takes the ticket's title from its first line", () => {
    expect(ticketTitle("# Add a Tab \n\nBody")).toBe("Add a Tab");
    expect(ticketTitle("#Add a Tab")).toBe("Add a Tab");
    expect(ticketTitle("Add a # Tab")).toBe("Add a # Tab");
  });
});
