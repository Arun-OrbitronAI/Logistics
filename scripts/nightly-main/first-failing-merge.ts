/**
 * Finding the merge that broke `main`, for the nightly check
 * (`scripts/nightly-main.ts`).
 *
 * Pure: the caller says how to run git and how to verify a commit, so a
 * test can stand in for the repository and for `npm run check`.
 */
import type { Git } from "../diff-base";

/** How far back to search when no nightly run has passed yet. */
export const FALLBACK_RANGE = 20;

/**
 * The merges to search and the commit taken to pass before them.
 *
 * `merges` are the first-parent commits of `main` after `base`, oldest
 * first, ending at HEAD.
 */
export type SearchRange = { base: string; merges: string[] };

/**
 * The range since `good`, the last commit a nightly run passed on. With no
 * `good`, the last `FALLBACK_RANGE` merges, after the commit before them;
 * a shorter history starts after its root commit. Null when there is
 * nothing after the base to check.
 */
export function searchRange(git: Git, good?: string): SearchRange | null {
  if (good) {
    const merges = git([
      "rev-list",
      "--first-parent",
      "--reverse",
      `${good}..HEAD`,
    ]);
    return merges.length > 0 ? { base: good, merges } : null;
  }
  const [base, ...merges] = git([
    "rev-list",
    "--first-parent",
    `--max-count=${FALLBACK_RANGE + 1}`,
    "HEAD",
  ]).reverse();
  return merges.length > 0 ? { base, merges } : null;
}

/** One command the nightly check runs at a commit, in order. */
export type VerificationStep = {
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
};

/**
 * What the nightly check runs at an installed commit: `check` (formatting,
 * lint, typecheck, boundaries, the full tests, mutation, the package checks
 * and Playwright). `MUTATE_DIFF_BASE` points its mutation run at every line
 * changed since `base`, the last commit the check passed on: on `main` the
 * usual base is HEAD itself, and mutation would grade nothing.
 *
 * Then Bombadil's exploration of the host (`test:explore`, ticket #43). HEAD
 * must have the script: if a merge drops it, the night fails rather than
 * passing with nothing explored. The search also visits commits from before
 * the script, so only there `--if-present` passes a commit without it.
 */
export function verificationSteps(
  base: string,
  at: "head" | "search"
): VerificationStep[] {
  return [
    {
      name: "check",
      command: "npm",
      args: ["run", "check"],
      env: { MUTATE_DIFF_BASE: base },
    },
    {
      name: "explore",
      command: "npm",
      args: [
        "run",
        "test:explore",
        ...(at === "search" ? ["--if-present"] : []),
      ],
    },
  ];
}

/**
 * The first of `merges` that fails, by binary search.
 *
 * `merges` are the first-parent commits of `main` in order, oldest first.
 * The newest is known to fail and the commit before the oldest is taken to
 * pass, so a failure is found in about log2(n) runs of `passes`.
 */
export async function findFirstFailingMerge(
  merges: readonly string[],
  passes: (sha: string) => Promise<boolean>
): Promise<string> {
  if (merges.length === 0) {
    throw new Error("No merges to search: the range is empty.");
  }
  let low = 0;
  let high = merges.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (await passes(merges[middle])) low = middle + 1;
    else high = middle;
  }
  return merges[low];
}
