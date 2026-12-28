# Releasing the package

`@arun-orbitronai/analytics-dashboard` is released with
[Changesets](https://github.com/changesets/changesets) to GitHub Packages
(ADR 0013). A release goes out only when a person merges the _Version
packages_ pull request.

## Turn it on

A change to `.github/` needs a person to merge it (ADR 0014,
[merge-policy.md](./merge-policy.md)), so the workflow is staged in this
directory. A person turns it on:

```sh
git mv docs/agents/release.yml .github/workflows/release.yml
```

It uses the `FACTORY_PAT` the other workflows already use (see
[factory.md](./factory.md#secrets-and-variables)) to open the pull request,
and the repository's own `GITHUB_TOKEN` to publish.

## Record a change

A pull request that changes what a Product sees of the package (its
interface, its behaviour, its styles or its docs) adds a changeset:

```sh
npm run changeset
```

It asks for the bump and a line for the changelog, and writes a file to
`.changeset/`. Commit it with the change. While the package is `0.x`:

| Bump    | When                                                                                            |
| ------- | ----------------------------------------------------------------------------------------------- |
| `minor` | Anything breaking: a removed or changed export, or any change to the Dashboard document's shape |
| `patch` | Everything else: a fix, a new export, a new `messages` key, a doc                               |

After `1.0.0`, a breaking change is `major` and a new export `minor`. Say
in the changeset what a Product must do to upgrade.

## Release

1. On every push to `main` with changesets in `.changeset/`, the workflow
   opens or updates the _Version packages_ pull request. It runs
   `npm run version-packages`: `changeset version` bumps the package's
   version, writes `packages/analytics-dashboard/CHANGELOG.md` and deletes
   the changesets, then the lockfile follows the new version.
2. A person reviews it and merges it. The factory never merges it: it is not
   an agent's pull request.
3. The workflow then runs `npm run release`: it builds the package and
   `changeset publish` publishes it (its `prepack` strips the `source`
   condition), tags `@arun-orbitronai/analytics-dashboard@<version>`, and
   the action creates the GitHub Release from the changelog.

`npx changeset status` shows what the next release holds.
