# A ticket's acceptance tests are written before it is built, and fixed after

Before a chain ticket is built, a separate agent (the acceptance step,
`.sandcastle/agent-workflows/acceptance/`) turns its acceptance criteria into
tests at the spec's seams: `<Dashboard>` and the document model in jsdom
(`*.acceptance.test.ts(x)`), and the host in Playwright
(`e2e/*.acceptance.spec.ts`). The step refuses a test that already passes on
`main`, records each test's SHA-256 in `.sandcastle/acceptance/ticket-<n>.json`,
and commits both with an `Acceptance-Tests: #<n>` trailer as the branch's
first commit.

`npm run lint:acceptance`, part of `npm run check` and so of CI, then fails
when:

- a listed test no longer matches its hash; or
- a commit on the branch since `main` touches a listed test or any manifest,
  other than the trailer commits at the very start of the branch.

The tests are ordinary Vitest and Playwright tests, so `npm run check`
already requires them to pass. "Meets the spec" becomes something CI checks,
not the reviewer's opinion.

## Considered Options

- **The reviewer judges the spec axis alone.** What the review does today;
  it reads the diff it is judging, and the implementer writes the tests that
  grade it.
- **A required status check in `.github/`.** Needs a person to merge every
  change (ADR 0014), and runs only in CI. The guard in `npm run check` runs
  the same in CI, in the agents' own runs and on a laptop.
- **Hashes only.** Works on CI's one-commit checkout, but an implementer that
  edits a test and its manifest together passes. So the guard also reads the
  branch's history, fetching `main` when the checkout is shallow.

## Consequences

Only commits at the start of the branch get the pass, so the step must run
before implement. A person who must change an acceptance test does it the
same way: a trailer commit at the start of a branch. An agent could forge one
by rewriting the branch's history; the guard stops mistakes, and the
reviewer and the person merging stop the rest. A test that fails on `main`
for the wrong reason (a typo) still passes the red check: the step's prompt
asks for each test to fail for the missing behaviour, but nothing proves it.
The workflow step that runs the acceptance step lives in
`agent-implement-spec.yml`, so a person adds it.
