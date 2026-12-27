import { describe, expect, it } from "vitest";
import { findDiffBase, type Git } from "./diff-base";

// A fake git: answers from a table keyed by the arguments, and records each
// call. A missing answer throws, as git does, unless the call is optional.
function fakeGit(answers: Record<string, string[]>) {
  const calls: string[] = [];
  const git: Git = (args, { optional = false } = {}) => {
    const key = args.join(" ");
    calls.push(key);
    if (key in answers) return answers[key];
    if (optional) return [];
    throw new Error(`git ${key} failed`);
  };
  return { git, calls };
}

const pullRequest = { GITHUB_BASE_REF: "main" };
const shallow = { "rev-parse --is-shallow-repository": ["true"] };
const full = { "rev-parse --is-shallow-repository": ["false"] };
const fetchParents = "fetch --no-tags --depth=2 origin merge";

describe("findDiffBase in a pull request's shallow checkout", () => {
  it("fetches the merge commit's parents and diffs from the base parent", () => {
    const { git, calls } = fakeGit({
      ...shallow,
      "rev-parse HEAD": ["merge"],
      [fetchParents]: [],
      "rev-list --parents -n 1 HEAD": ["merge base head"],
    });

    expect(findDiffBase(git, pullRequest)).toBe("base");
    expect(calls).toContain(fetchParents);
  });

  it("throws when the checkout is not a merge commit", () => {
    const { git } = fakeGit({
      ...shallow,
      "rev-parse HEAD": ["merge"],
      [fetchParents]: [],
      "rev-list --parents -n 1 HEAD": ["merge base"],
    });

    expect(() => findDiffBase(git, pullRequest)).toThrow(
      "HEAD (merge) is not a pull request's merge commit: it has 1 parent(s)."
    );
  });

  it("throws when the parents cannot be fetched", () => {
    const { git } = fakeGit({ ...shallow, "rev-parse HEAD": ["merge"] });

    expect(() => findDiffBase(git, pullRequest)).toThrow("git fetch");
  });
});

describe("findDiffBase from a merge base", () => {
  it("uses the merge base with origin/main, even on a pull request", () => {
    const { git, calls } = fakeGit({
      "merge-base HEAD origin/main": ["remote"],
      "merge-base HEAD main": ["local"],
    });

    expect(findDiffBase(git, pullRequest)).toBe("remote");
    expect(calls.some((call) => call.startsWith("fetch"))).toBe(false);
  });

  it("falls back to the merge base with main", () => {
    const { git } = fakeGit({ "merge-base HEAD main": ["local"] });

    expect(findDiffBase(git, {})).toBe("local");
  });

  it("never fetches into a full clone, so it never makes it shallow", () => {
    const { git, calls } = fakeGit(full);

    expect(findDiffBase(git, pullRequest)).toBeNull();
    expect(calls.some((call) => call.startsWith("fetch"))).toBe(false);
  });

  it("is null in a shallow clone outside a pull request", () => {
    const { git } = fakeGit(shallow);

    expect(findDiffBase(git, { GITHUB_BASE_REF: "" })).toBeNull();
  });
});

describe("findDiffBase with MUTATE_DIFF_BASE", () => {
  it("returns the named base without asking git", () => {
    const { git, calls } = fakeGit({});

    expect(findDiffBase(git, { MUTATE_DIFF_BASE: "abc123" })).toBe("abc123");
    expect(calls).toEqual([]);
  });

  it("ignores an empty MUTATE_DIFF_BASE", () => {
    const { git } = fakeGit({ "merge-base HEAD origin/main": ["fromMain"] });

    expect(findDiffBase(git, { MUTATE_DIFF_BASE: "" })).toBe("fromMain");
  });
});
