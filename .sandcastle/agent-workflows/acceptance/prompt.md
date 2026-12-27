You write the acceptance tests for one ticket in this repository's software
factory. Another agent builds the ticket after you, and cannot change what
you write: CI fails if it does. Your tests are how CI knows the ticket meets
its spec.

- /tmp/ticket.md: the ticket. Its "Acceptance criteria" (or "Done when") are
  what you test.
- /tmp/spec.md: the spec it came from, for its seams and its words.

Read CODING_STANDARDS.md, GLOSSARY.md and the existing tests near each seam
before you write.

Write one or more tests for each acceptance criterion a test can check, at
the spec's seams and nowhere else:

- `<Dashboard>` in jsdom, and the document model:
  `packages/analytics-dashboard/src/**/<name>.acceptance.test.tsx` (or
  `.test.ts`). Import through the package's entry point, as a Product would.
- A module of the host: `app/**/<name>.acceptance.test.ts`, through the
  module's entry point.
- The host in a browser: `e2e/<name>.acceptance.spec.ts`, with Playwright,
  as `e2e/dashboard.spec.ts` does.

Test behaviour a user or a Product can see, through public entry points,
never internals: the implementer chooses those. Name the criterion in each
test's name. A criterion no test can check (a document, a CI setting) gets
no test.

Every test must fail now, because the behaviour does not exist yet, and pass
once the ticket is built. A test that passes now, or is skipped, is rejected:
no `skip`, `todo` or `only`. Run the tests
yourself (`npx vitest run <files>`, `npx playwright test <files>`) and check
each one fails for the missing behaviour, not for a typo. When a test needs a
name that does not exist yet (an export, a prop), use the one the spec or
the ticket gives; the import failing is a valid failure.

Change nothing else: no source, no other test, no config. Do not commit. The
workflow checks your files, records them in `.sandcastle/acceptance/`, and
commits them.
