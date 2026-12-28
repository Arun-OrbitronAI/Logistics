# The host is explored by Bombadil, nightly and on the release pull request

The spec (#26, Testing Decisions) asked for a Bombadil spike, with
fast-check-driven Playwright as the fallback. The spike (ticket #43)
succeeded: Bombadil 0.9.0 drove the built host headless in the system's
Chrome, signed in as each seeded User, and reached the Dashboard, Edit mode,
the Catalog, the Move menus and Copy to tab within two minutes, with no
script of ours telling it how. So Bombadil it is, pinned to an exact version
while it is `0.x`.

`npm run test:explore` builds and serves the host on its own database and
port, then lets Bombadil explore for a time limit (10 minutes by default),
checking the properties in `scripts/explore/spec.ts`. The nightly check of
`main` runs it after `check`; a staged workflow runs it for 20 minutes on
Changesets' release pull request, which the release workflow opens with
`FACTORY_PAT` so that workflows start on it (ADR 0013). It is not in
`npm run check`.

The properties are Bombadil's defaults but for `noHttpErrorCodes`, which
the host's deliberate 400, 403 and 404 answers fail within seconds, replaced
by "no 5xx"; and the host's own, read off the page as a User sees it.

## Considered Options

- **fast-check-driven Playwright, the fallback.** We would write and keep
  the action model ourselves: which buttons exist on which page, and when.
  Bombadil finds the actions from the page, so a new control is explored the
  day it ships.
- **Bombadil on every pull request.** Random exploration that finds an old
  bug fails a pull request that did not cause it, and minutes of it would
  double the time `check` takes.
- **Bombadil's `noHttpErrorCodes` kept, with the host changed to answer 200
  with an error.** The status is the honest answer to a refused request; the
  property was the wrong one for this host.

## Consequences

- Bombadil's npm package carries its binaries (about 50 MB) and finds
  Chrome on the machine; it downloads no browser.
- A property that a transient state can break (signing out while the
  Dashboard loads answers 401) is written as "does not stay broken for 5
  seconds", which a persistent failure still breaks.
- A nightly failure starts the search for the first failing merge, which
  reruns a random exploration at each commit. A rare failure can therefore
  name the wrong merge; the revert pull request waits for a person anyway.
- A relative import in the spec names its file with `.ts`, which Bombadil's
  bundler needs; `tsconfig.json` allows it (`allowImportingTsExtensions`).
