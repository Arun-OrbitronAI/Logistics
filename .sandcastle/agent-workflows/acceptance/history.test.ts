import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkAcceptance } from "./history";
import { buildManifest, commitMessage, manifestPath } from "./protect";

// A real repository, end to end: main, the acceptance step's commit, then
// the implementer's.

const TEST = "e2e/tabs.acceptance.spec.ts";
let cwd: string;

const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd, encoding: "utf8" });

const write = (file: string, content: string): void => {
  fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
  fs.writeFileSync(path.join(cwd, file), content);
};

const commit = (message: string): void => {
  git("add", "-A");
  git("commit", "--quiet", "--no-verify", "-m", message);
};

const acceptanceStep = (content = "test('adds a Tab')"): void => {
  write(TEST, content);
  const manifest = buildManifest(55, [{ path: TEST, content }]);
  write(manifestPath(55), JSON.stringify(manifest));
  commit(commitMessage(55, "Tabs"));
};

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), "acceptance-"));
  git("init", "--quiet", "--initial-branch=main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "test");
  git("config", "core.hooksPath", "/dev/null");
  write("src/app.ts", "export {};\n");
  commit("main");
  git("checkout", "--quiet", "-b", "ticket");
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

describe("checkAcceptance", () => {
  it("passes a branch whose implementer left the tests alone", () => {
    acceptanceStep();
    write("src/app.ts", "export const tabs = 1;\n");
    commit("Build the tabs");
    expect(checkAcceptance({ cwd, base: "main" })).toEqual({
      problems: [],
      historyChecked: true,
    });
  });

  it("fails an implement commit that rewrites a test and its manifest to match", () => {
    acceptanceStep();
    acceptanceStepAgainAsImplementer();
    const { problems } = checkAcceptance({ cwd, base: "main" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(
      '"Make the test pass" changes acceptance tests'
    );
    expect(problems[0]).toContain(TEST);
  });

  it("fails a test edited without its manifest, from the hashes alone", () => {
    acceptanceStep();
    write(TEST, "test.skip('adds a Tab')");
    const result = checkAcceptance({ cwd, base: "no-such-base" });
    expect(result.historyChecked).toBe(false);
    expect(result.problems).toEqual([
      `${TEST} is an acceptance test of #55, and it no longer matches its hash in .sandcastle/acceptance.`,
    ]);
  });

  it("protects a merged ticket's tests from a later branch that deletes them", () => {
    acceptanceStep();
    git("checkout", "--quiet", "main");
    git("merge", "--quiet", "--ff-only", "ticket");
    git("checkout", "--quiet", "-b", "later");
    git("rm", "--quiet", "-r", TEST, manifestPath(55));
    commit("Tidy the e2e folder");
    const { problems } = checkAcceptance({ cwd, base: "main" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(TEST);
    expect(problems[0]).toContain(manifestPath(55));
  });

  it("passes a repository with no acceptance tests at all", () => {
    write("src/app.ts", "export const x = 1;\n");
    commit("Something");
    expect(checkAcceptance({ cwd, base: "main" }).problems).toEqual([]);
  });
});

function acceptanceStepAgainAsImplementer(): void {
  const content = "test.skip('adds a Tab')";
  write(TEST, content);
  write(
    manifestPath(55),
    JSON.stringify(buildManifest(55, [{ path: TEST, content }]))
  );
  commit("Make the test pass");
}
