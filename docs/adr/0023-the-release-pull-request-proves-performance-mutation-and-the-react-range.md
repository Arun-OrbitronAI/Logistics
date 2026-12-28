# The release pull request proves performance, mutation and the React range

Three gates run on the release pull request (Changesets' _Version packages_)
and never on an ordinary one, because each costs minutes to an hour and
grades the whole release, not one change:

- **NFR-1, throttled** (`npm run release:nfr`). Playwright opens Sam's
  Dashboard on the built host with Chrome throttled to slow 4G (150 ms
  latency, 1.6 Mbit/s down, 750 kbit/s up, cache off) and the CPU four times
  slower. The active Tab's first Frame shows within **3 s** of the
  navigation, and every Frame in the viewport has loaded within **5 s**.
  Sam has both Roles, so the fullest Template Tab. The run never retries: a
  retry hides a slow run.
- **Mutation, 80%** (`npm run release:mutation`). Stryker mutates every line
  of the logic modules, the `.ts` files of the package's `src/` and of
  `app/modules/`, and fails under an 80% score. Components (`.tsx`) are out:
  their tests assert what a User observes, and a mutant there mostly
  changes markup. The run records per-test coverage and starts only the
  tests that reach each mutant; the diff run of every pull request keeps
  `coverageAnalysis: "off"` and its 100% bar.
- **The React range** (`npm run release:react-matrix`). The package's tests
  run on the newest 19.2 patch, the floor of the `^19.2` peer range
  (ADR 0007), and on the newest stable 19.x, read from the registry on the
  day. The host keeps the React its lockfile pins.

The workflow is staged in `docs/agents/release-gates.yml` until a person
moves it into `.github/` (ADR 0014).

## Considered Options

- **Run them in `npm run check`.** Every pull request would pay an hour of
  mutation and a throttled run whose budgets a single change rarely moves.
- **A per-file 80% bar.** A small file of a few mutants swings by tens of
  points on one survivor; the bar is on the logic modules together.
- **Test React's 19.2.0 as the floor.** A Product on 19.2 takes its patches;
  the newest 19.2 patch is the 19.2 a Product runs.

## Consequences

- The source PRD's text of NFR-1 is not in this repository; the conditions
  and budgets above are the ones the release is held to, set in
  `scripts/release/nfr-1.ts`. Changing them is a change to this ADR.
- A release whose logic modules fall under 80% needs tests before it ships,
  not a lower bar.
