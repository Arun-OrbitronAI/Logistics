# The framework is published from a workspace to GitHub Packages under the owner's scope

The framework lives in this repository as the npm workspace
`packages/analytics-dashboard`, beside the reference host, which imports it
through the workspace while developing. It is built with tsdown into ESM and
`.d.ts` with two entries, `.` and `./widgets`, plus one precompiled
`styles.css`. A `prepack` step strips the source export condition, checked by
`npm pack`. It is published to GitHub Packages as
`@arun-orbitronai/analytics-dashboard`, the scope following the repository's
owner. Versions are `0.x` until the reference host and one Product run it, and
any change to the saved **Dashboard document** is breaking. Changesets records
changes; its _Version packages_ pull request, merged by a person, is the only
release: it publishes, writes the changelog and tags a GitHub Release.

## Considered Options

- **A separate repository for the package.** Every change to the framework
  would need a release before the reference host could prove it.
- **Publishing to npmjs.com.** Public by default, or a paid organisation for
  private packages; the code is internal.
- **The `@orbitronai-repo` organisation scope, beside the NovaOS packages.**
  Products would reuse their existing registry setup, but it means moving the
  repository into that organisation first. Kept as is by the owner's choice.
- **Publishing on every merge to `main`.** No person decides when a version
  goes out.

## Consequences

The package belongs to a personal GitHub account: each Product's npm config
maps `@arun-orbitronai` to GitHub Packages and its CI needs a token that can
read that account's packages. Publishing needs no new secret: the release
workflow publishes with the repository's own token, and opens the _Version
packages_ pull request with the factory's `FACTORY_PAT`, because GitHub starts
no workflow on a pull request its own token opened. Moving to an organisation
later renames the package, which every Product must follow.

## Amendments

- 2026-12-28, PR #82: the _Version packages_ pull request is opened with
  `FACTORY_PAT`, where this ADR said the release workflow used only the
  repository's own token. Its `check`, and any other workflow that runs on the
  release pull request, would never have started.
