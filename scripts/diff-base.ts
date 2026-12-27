/**
 * The commit that "your diff" is measured from, for `scripts/mutate-diff.ts`.
 *
 * First the merge base with `origin/main`, then with `main`. Not the reflog:
 * any `git reset` (implement-spec resets a worktree onto the integration
 * branch) or a fresh worktree would then hide the branch's earlier commits,
 * and the run would pass on nothing.
 *
 * A pull request's `check` job has neither ref: its checkout is GitHub's
 * merge commit of the pull request into its base, one commit deep. So when
 * the clone is shallow and `GITHUB_BASE_REF` is set, the base is that merge
 * commit's first parent, the base the merge was made against, and the diff
 * from it to the work tree is exactly what the pull request changes. The
 * parent is fetched first, as the clone does not hold it. A checkout that is
 * not a merge commit throws: diffing against nothing would mutate nothing and
 * pass. A full clone is never fetched into: a fetch with `--depth` would make
 * it shallow.
 *
 * Any other clone with neither ref gets null, and the caller examines only
 * the uncommitted changes.
 *
 * `MUTATE_DIFF_BASE` names the base instead, ahead of all of the above. The
 * nightly check of `main` (`scripts/nightly-main.ts`) sets it to the last
 * commit it passed on: on `main` itself the merge base is HEAD, and the diff
 * would be empty.
 */
export type Git = (
  args: string[],
  options?: { optional?: boolean }
) => string[];

export function findDiffBase(
  git: Git,
  env: Record<string, string | undefined>
): string | null {
  if (env.MUTATE_DIFF_BASE) return env.MUTATE_DIFF_BASE;
  for (const ref of ["origin/main", "main"]) {
    const [sha] = git(["merge-base", "HEAD", ref], { optional: true });
    if (sha) return sha;
  }
  const [shallow] = git(["rev-parse", "--is-shallow-repository"]);
  if (shallow === "true" && env.GITHUB_BASE_REF) return pullRequestBase(git);
  return null;
}

function pullRequestBase(git: Git): string {
  const [head] = git(["rev-parse", "HEAD"]);
  git(["fetch", "--no-tags", "--depth=2", "origin", head]);
  const [commit = ""] = git(["rev-list", "--parents", "-n", "1", "HEAD"]);
  const parents = commit.split(" ").slice(1);
  if (parents.length !== 2) {
    throw new Error(
      `GITHUB_BASE_REF is set, but HEAD (${head}) is not a pull request's merge commit: it has ${parents.length} parent(s).`
    );
  }
  return parents[0];
}
