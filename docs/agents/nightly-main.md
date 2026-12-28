# The nightly check of main

If a merge breaks `main`, the factory notices overnight. It opens a pull
request that reverts the merge and pauses the chain, so no more tickets get
built on top of the break.

## Turn it on

A change to `.github/` needs a person to merge it (ADR 0014,
[merge-policy.md](./merge-policy.md)), so the workflow is staged in this
directory. A person turns it on:

```sh
git mv docs/agents/nightly-main.yml .github/workflows/nightly-main.yml
```

It needs the `FACTORY_PAT` that the other workflows already use (see
[factory.md](./factory.md#secrets-and-variables)).

## What it runs

At 03:00 UTC, and from the Run workflow button,
[`scripts/nightly-main.ts`](../../scripts/nightly-main.ts) runs
`npm run check` on `main`: formatting, lint, typecheck, boundaries, the full
tests, mutation, the package checks and Playwright. Mutation grades every
line merged since the last green night: `MUTATE_DIFF_BASE` gives it that
base, since on `main` the usual diff against `origin/main` is empty.

Then Bombadil explores the host for ten minutes (`npm run test:explore`, a
second step in `verificationSteps` in
`scripts/nightly-main/first-failing-merge.ts`): see [explore.md](./explore.md).

## When it fails

1. **It finds the first failing merge.** It runs a binary search over the
   first-parent commits of `main` since the last green night, verifying each
   in a fresh worktree. With no green night yet, it searches the last 20.
2. **It opens a revert.** The branch is `nightly/revert-<sha>` and the pull
   request is labelled `needs-a-human`. A person reviews and merges it. If a
   revert for that merge is already open, it opens no second one.
3. **It pauses the chain.** It takes `agent:implement-spec` off every open
   spec and comments on each one, saying why. It does this even when git
   could not make a clean revert, and when the search died or ran out of
   time before it named a merge.

To resume, merge the revert (or fix `main` another way), then put
`agent:implement-spec` back on the spec.

The search job runs the repository's code at old commits, so it has only the
read-only `GITHUB_TOKEN`. Only the job that opens the pull request and moves
labels has `FACTORY_PAT`, and that job runs only `git` and `gh`.
