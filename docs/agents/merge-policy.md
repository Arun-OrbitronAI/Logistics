# Merge policy

Which changes always need a careful human review, and when a pull request may
merge without one.

## One-way doors

A one-way door is a change that is hard to undo once it ships. A pull request
that touches any of these always needs a careful human review, however small
it is:

- **The database schema and its migrations.** Anything in `app/db/` or
  `drizzle/`. A migration that has run on real data cannot simply be reverted:
  dropping a column loses what it held.
- **Sign-in, sessions and permission checks.** `app/lib/session.server.ts`,
  `app/lib/services.server.ts` (who the user is), and every permission rule in
  a module (such as `canChangeTask`). A wrong rule lets someone act on data
  that is not theirs.
- **Secrets and environment.** Reading a new secret, or changing how one is
  read (`process.env`), and any deployment configuration.
- **How money is stored or rounded**, once the app handles money: the type
  that holds an amount, its unit, and every rounding rule.
- **Anything in `.github/`, `.claude/` or `.agents/`.** These change how the
  factory itself works: CI, agent workflows, skills and agent settings.

## Auto-merge

A pull request may merge without a human review only if **all** of these are
true:

1. It is easy to undo: reverting the commit restores the old behaviour.
2. Its blast radius is small: one module or one screen.
3. It changes no saved data: no schema change, no migration, and no change to
   the format of data saved in the browser.
4. `npm run check` and the automated review are both green.

If any one is false, or you are not sure, a human reviews it.

## Required checks

Auto-merge relies on CI, not on what the review agent reports. CI's `check`
job runs `npm run check`, which fails the pull request when any of these fail:

- the migration guard (`npm run check:migrations`): snapshot drift, an edited
  merged migration, or data a new migration loses that the body does not
  declare under `## Data loss` (ADR 0015);
- the tests, including every vitest-axe assertion, and the access-rules table
  (`app/test/access-rules.test.ts`);
- Stryker on the lines the pull request changed (`npm run test:mutation`,
  which in CI diffs against the base GitHub merged the pull request into; any
  surviving mutant fails it, `thresholds.break` in `stryker.conf.mjs`);
- the package's `size-limit` budgets (`npm run check:package`);
- the Playwright suite against the built host (`npm run test:e2e`).

`main`'s ruleset lists `check` as a required status check, so none of these
can be skipped by a merge.

## This repository

With the repo variable `FACTORY_AUTO_MERGE_ONE_WAY` set to `true`, conditions 1
to 3 and the one-way doors above do not stop auto-merge, except `.github/`,
`.claude/` and `.agents/`, which always need a person (ADR 0014). Turn it off before the app holds real data.
