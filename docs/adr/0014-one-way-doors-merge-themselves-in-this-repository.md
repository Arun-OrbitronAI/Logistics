# One-way doors merge themselves in this repository

In this repository a pull request that touches a one-way door (schema and
migrations, sign-in and permission checks, secrets, money or saved data) may
merge without a human review, the
same as any other. The review workflow skips its Door and one-way-door checks
when the repo variable `FACTORY_AUTO_MERGE_ONE_WAY` is `true`. Everything else
still holds: `FACTORY_AUTO_MERGE` must be `true`, the review verdict must be
PASS on both axes with its fixes on the same pull request, and `main`'s
required checks must pass before GitHub merges it.

## Considered Options

- **Keep the merge policy as written.** Every schema, Roles, saved-data and
  workflow ticket in the dashboard spec (#26) would stop at `needs-a-human`,
  and the chain would wait on a person for most of its tickets. The owner
  chose speed: the database is disposable (`npm run db:seed`), nothing is
  deployed, and there is no real data to lose.
- **Remove the checks outright.** Setting the variable back to anything but
  `true` restores the full policy without a code change.

## Consequences

A wrong migration, permission rule or workflow change can reach `main`
unread; it is caught only by `check`, the tests and the review agent, and
undone by a revert. A pull request that changes `.github/`, `.claude/` or `.agents/` still needs
a person: otherwise an agent's pull request could change the review workflow,
this switch included. A failed verdict is reviewed once more automatically
(`review:retried`) before a person is asked. Turn the variable off before
the app holds real data or is deployed. A failing verdict or an explore stop
still needs a person.
