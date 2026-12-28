# The release pull request's gates

The release is Changesets' _Version packages_ pull request, merged by a
person (ADR 0013). Beside `check`, it runs three gates that an ordinary pull
request does not (ADR 0023):

| Gate             | Command                        | Passes when                                                              |
| ---------------- | ------------------------------ | ------------------------------------------------------------------------ |
| NFR-1, throttled | `npm run release:nfr`          | on slow 4G and a 4× slower CPU, the Dashboard shows in 3 s, loads in 5 s |
| Mutation         | `npm run release:mutation`     | Stryker scores the logic modules at 80% or more                          |
| React range      | `npm run release:react-matrix` | the package's tests pass on the newest 19.2 patch and newest 19.x        |

Each runs locally too. `release:nfr` seeds its own database and builds the
host, as `npm run test:e2e` does, and writes its HTML report, with the
measured times, to `reports/nfr-1/`. `release:mutation` writes its report to
`reports/mutation/`; read it with the `mutation-testing` skill.
`release:react-matrix` installs each React with `--no-save` and puts the
lockfile's back afterwards.

None of them joins `npm run check`: a `release:` script is not a `lint:` or
`check:` script (`scripts/check/steps.ts`).

## Turn it on

A change to `.github/` needs a person to merge it (ADR 0014,
[merge-policy.md](./merge-policy.md)), so the workflow is staged here:

```sh
git mv docs/agents/release-gates.yml .github/workflows/release-gates.yml
```

It runs on a pull request from `changeset-release/main`, the branch
Changesets' action opens the release from, and from the Run workflow button.
To make a gate required, add its job (`nfr-1`, `mutation`, `react-matrix`) to
`main`'s ruleset as a status check.
