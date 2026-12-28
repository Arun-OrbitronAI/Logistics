# Exploring the host with Bombadil

[Bombadil](https://github.com/antithesishq/bombadil) drives the built
reference host in Chrome for a time limit: it signs in as any seeded User,
clicks, types, scrolls, goes Back and reloads at random, and checks a set of
properties in every state it reaches. Scripted Playwright (`e2e/`) checks
what we thought of; Bombadil looks for the broken state we did not. ADR 0024
records why it is Bombadil and why it runs only nightly and on the release
pull request.

## Run it

```sh
npm run test:explore                          # 10 minutes
EXPLORE_TIME_LIMIT=2m npm run test:explore    # s, m, h or d
```

[`scripts/explore.ts`](../../scripts/explore.ts) seeds its own
`explore.db`, builds, serves the host on port 5182 and runs Bombadil from
`/login`. It stops at the first property that fails, and exits non-zero. It
needs Chrome or Chromium installed where Bombadil looks for it
(`/usr/bin/google-chrome` and the usual places); GitHub's Ubuntu runners
have it.

It is not part of `npm run check`: a random exploration on every pull
request would be slow and, when it found an old bug, would block a change
that did not cause it.

## The properties

[`scripts/explore/spec.ts`](../../scripts/explore/spec.ts) holds them;
[`observations.ts`](../../scripts/explore/observations.ts) reads the page
for them, and its tests say what each reading means.

- No uncaught exception, no unhandled rejection, nothing logged at error
  level (Bombadil's defaults).
- No page and no fetch it makes answers 5xx. Bombadil's own
  `noHttpErrorCodes` is left out: the host answers 400, 403 and 404 on
  purpose.
- Every Dashboard's tab bar lists at least one Tab and shows exactly one.
- On the host's Dashboard, no Widget stays failed (loaded or stale) for 5
  seconds, and the Dashboard never stays unloaded. Both may fail for a moment
  when the User signs out while they load.
- No save conflict: one User in one browser never meets a change made
  somewhere else.

## When it fails

Bombadil prints the property, the state it failed in, and two commands:

```sh
npx bombadil browser inspect reports/explore/trace.bin
npx bombadil browser test http://localhost:5182/login scripts/explore/spec.ts \
  --no-screenshots --headless --no-sandbox --reproduce reports/explore/trace.bin
```

Reproducing needs the host served the same way: `npm run db:seed` and
`npm run start` with `DATABASE_PATH=explore.db PORT=5182` and any
`SESSION_SECRET`. In CI the trace is the run's `bombadil-trace` artifact.

Read the last few actions before the failing state: a property that fails
on something the host does on purpose is the property's bug, not the
host's.

## Where it runs

- **Nightly:** `verificationSteps` in
  [`scripts/nightly-main/first-failing-merge.ts`](../../scripts/nightly-main/first-failing-merge.ts)
  runs it after `check` (see [nightly-main.md](./nightly-main.md)). The
  search for the first failing merge reruns it at each commit; a commit from
  before the script existed passes. On `main`'s HEAD the script must exist: if
  a merge drops it, the night fails, though the search then names the newest
  merge, not the one that dropped it. Exploration is random, so a search after
  a rare failure can name the wrong merge: read the trace before merging the
  revert.
- **The release pull request:** [`explore.yml`](./explore.yml), staged here
  because a change to `.github/` needs a person. To turn it on:

  ```sh
  git mv docs/agents/explore.yml .github/workflows/explore.yml
  ```
