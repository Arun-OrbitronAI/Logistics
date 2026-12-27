import { describe, expect, it } from "vitest";
import {
  findFirstFailingMerge,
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
  it("runs check, then mutation since the base, in that order", () => {
    expect(
      verificationSteps("abc123").map(({ command, args, env }) => ({
        command,
        args,
        env,
      }))
    ).toEqual([
      { command: "npm", args: ["run", "check"], env: undefined },
      {
        command: "npm",
        args: ["run", "test:mutation"],
        env: { MUTATE_DIFF_BASE: "abc123" },
      },
    ]);
  });
});
