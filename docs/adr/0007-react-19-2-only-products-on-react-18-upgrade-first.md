# React 19.2 only; Products on React 18 upgrade first

The framework supports React 19.2 and later only. That is narrower than the
PRD's React 18 and 19 (NFR-7), and FlowNova, the first Product the PRD names,
still runs React 18.3.1 and must upgrade before it adopts the framework.
React 18 has had no release since 18.3.1 in April 2024. The reference host
already needs 19.2 because React Router 8 does. And React 19 features let the
framework keep a hidden Tab's state while pausing its polling (`<Activity>`),
which React 18 lacks.

## Considered Options

- **Support React 18 and 19.** FlowNova adopts as it is today, but the
  framework gives up those features and needs a separate React 18 test setup
  outside the host.
- **React 19.2 only, with FlowNova left out of v1.** Avoids imposing an
  upgrade, but leaves the framework without a Product beyond this repo's host.

## Consequences

Each Product on React 18 owns its own upgrade; this effort does not do it.
The detail is in the research note on the `research/react-range-and-internal-state`
branch.
