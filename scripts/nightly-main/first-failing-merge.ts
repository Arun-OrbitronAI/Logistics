/**
 * Finding the merge that broke `main`, for the nightly check
 * (`scripts/nightly-main.ts`).
 *
 * Pure: the caller says how to verify a commit, so a test can stand in for
 * `npm run check` with a list of which commits fail.
 */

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
 */
export function verificationSteps(base: string): VerificationStep[] {
  return [
    {
      name: "check",
      command: "npm",
      args: ["run", "check"],
      env: { MUTATE_DIFF_BASE: base },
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
