import { describe, expect, it } from "vitest";
import type { Git } from "../diff-base";
import {
  FALLBACK_RANGE,
  findFirstFailingMerge,
  searchRange,
  verificationSteps,
} from "./first-failing-merge";

const merges = ["m1", "m2", "m3", "m4", "m5", "m6", "m7"];

/** A `passes` that fails from `broken` on, and records what it was asked. */
function brokenFrom(broken: string) {
  const asked: string[] = [];
  const passes = async (sha: string) => {
    asked.push(sha);
    return merges.indexOf(sha) < merges.indexOf(broken);
  };
  return { asked, passes };
}

describe("findFirstFailingMerge", () => {
  it.each(merges)("finds %s when it is the first to fail", async (broken) => {
    const { passes } = brokenFrom(broken);
    expect(await findFirstFailingMerge(merges, passes)).toBe(broken);
  });

  it("never verifies the newest merge, which is known to fail", async () => {
    const { asked, passes } = brokenFrom("m7");
    await findFirstFailingMerge(merges, passes);
    expect(asked).not.toContain("m7");
  });

  it("verifies about log2(n) merges, not every one", async () => {
    const { asked, passes } = brokenFrom("m2");
    await findFirstFailingMerge(merges, passes);
    expect(asked.length).toBeLessThanOrEqual(3);
  });

  it("returns the only merge without verifying anything", async () => {
    const { asked, passes } = brokenFrom("m1");
    expect(await findFirstFailingMerge(["m1"], passes)).toBe("m1");
    expect(asked).toEqual([]);
  });

  it("refuses an empty range", async () => {
    await expect(findFirstFailingMerge([], async () => true)).rejects.toThrow(
      "range is empty"
    );
  });
});

describe("verificationSteps", () => {
  it("runs check on HEAD, with mutation graded since the base, then the exploration, which must exist", () => {
    expect(
      verificationSteps("abc123", "head").map(({ command, args, env }) => ({
        command,
        args,
        env,
      }))
    ).toEqual([
      {
        command: "npm",
        args: ["run", "check"],
        env: { MUTATE_DIFF_BASE: "abc123" },
      },
      {
        command: "npm",
        args: ["run", "test:explore"],
        env: undefined,
      },
    ]);
  });

  it("passes a commit from before the exploration when searching", () => {
    expect(verificationSteps("abc123", "search")[1].args).toEqual([
      "run",
      "test:explore",
      "--if-present",
    ]);
  });
});

/** A git that answers `rev-list` from a table keyed by the arguments. */
function fakeGit(answers: Record<string, string[]>): Git {
  return (args) => {
    const key = args.join(" ");
    if (key in answers) return answers[key];
    throw new Error(`git ${key} failed`);
  };
}

const fallback = `rev-list --first-parent --max-count=${FALLBACK_RANGE + 1} HEAD`;

describe("searchRange", () => {
  it("searches the merges since the last green night, oldest first", () => {
    const git = fakeGit({
      "rev-list --first-parent --reverse good..HEAD": ["m1", "m2"],
    });
    expect(searchRange(git, "good")).toEqual({
      base: "good",
      merges: ["m1", "m2"],
    });
  });

  it("has nothing to search when nothing merged since the green night", () => {
    const git = fakeGit({ "rev-list --first-parent --reverse good..HEAD": [] });
    expect(searchRange(git, "good")).toBeNull();
  });

  it("without a green night, takes the commit before the last merges to pass", () => {
    const newestFirst = Array.from(
      { length: FALLBACK_RANGE + 1 },
      (_, i) => `c${FALLBACK_RANGE - i}`
    );
    const range = searchRange(fakeGit({ [fallback]: newestFirst }));
    expect(range?.base).toBe("c0");
    expect(range?.merges).toHaveLength(FALLBACK_RANGE);
    expect(range?.merges[0]).toBe("c1");
    expect(range?.merges.at(-1)).toBe(`c${FALLBACK_RANGE}`);
  });

  it("starts a short history after its root commit", () => {
    const git = fakeGit({ [fallback]: ["head", "root"] });
    expect(searchRange(git)).toEqual({ base: "root", merges: ["head"] });
  });

  it("has nothing to search in a history of one commit", () => {
    expect(searchRange(fakeGit({ [fallback]: ["root"] }))).toBeNull();
  });
});
