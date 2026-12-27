# The host and the tests run the package from its source

The package's export map carries a `source` condition that points each entry
at `src/`. The reference host (Vite, for the client and the server), the
TypeScript check (`customConditions`) and the package's own tests ask for it,
so they all import `@arun-orbitronai/analytics-dashboard` by its package name
and get `src/`: a change to the package shows in the host without a rebuild,
and the tests go through the same import a Product writes. `prepack` strips the
condition, so a published copy points only at `dist/`, and
`scripts/check-pack.js` packs the package on every `npm run check` to prove it.
It follows from ADR 0005: the host imports the package as any other Product
would.

## Considered Options

- **Build the package, and point the host and the tests at `dist/`.** What a
  Product really installs, but every change needs a rebuild before the host or
  the tests see it, and a stale `dist/` passes or fails for the wrong reason.
- **A path alias from the package name to `src/`.** No rebuild, but it is
  repeated in every tool's config, and the export map, the thing a Product
  resolves, is never exercised.

## Consequences

`dist/` is exercised only by `npm run check:package` (the size budgets and the
pack check), not by the host or the tests. A tool that resolves the package
must ask for the `source` condition, or it gets `dist/` and fails until a build
has run.
