import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Git } from "../diff-base";
import { baseCommit, pullRequestBody, readMigrations } from "./sources";

describe("readMigrations", () => {
  it("reads drizzle/ in journal order", () => {
    const tags = readMigrations(join(import.meta.dirname, "../../drizzle")).map(
      (m) => m.tag
    );
    expect(tags.slice(0, 2)).toEqual([
      "0000_rainy_tag",
      "0001_rename_user_role_to_access_level",
    ]);
  });
});

describe("pullRequestBody", () => {
  const eventFile = (event: unknown) => {
    const file = join(mkdtempSync(join(tmpdir(), "event-")), "event.json");
    writeFileSync(file, JSON.stringify(event));
    return file;
  };

  it("prefers PR_BODY", () => {
    expect(pullRequestBody({ PR_BODY: "## Data loss" })).toBe("## Data loss");
  });

  it("reads the body from the GitHub Actions event", () => {
    const path = eventFile({ pull_request: { body: "the body" } });
    expect(pullRequestBody({ GITHUB_EVENT_PATH: path })).toBe("the body");
  });

  it("reads an empty body, or no pull request, as nothing declared", () => {
    const empty = eventFile({ pull_request: { body: null } });
    expect(pullRequestBody({ GITHUB_EVENT_PATH: empty })).toBe("");
    const push = eventFile({ ref: "refs/heads/main" });
    expect(pullRequestBody({ GITHUB_EVENT_PATH: push })).toBe("");
    expect(pullRequestBody({})).toBe("");
  });
});

describe("baseCommit", () => {
  const calls: string[][] = [];
  const git: Git = (args) => {
    calls.push(args);
    return args[0] === "merge-base" ? ["abc123"] : [];
  };

  it("prefers MIGRATION_BASE", () => {
    expect(baseCommit({ MIGRATION_BASE: "base" }, git)).toBe("base");
  });

  it("uses the merge base with origin/main, and fetches nothing", () => {
    calls.length = 0;
    expect(baseCommit({ GITHUB_BASE_REF: "main" }, git)).toBe("abc123");
    expect(calls.some(([command]) => command === "fetch")).toBe(false);
  });

  it("fails when there is no base to compare with", () => {
    const noBase: Git = (args) => (args[0] === "rev-parse" ? ["false"] : []);
    expect(() => baseCommit({}, noBase)).toThrow(/found no base branch/);
  });
});
