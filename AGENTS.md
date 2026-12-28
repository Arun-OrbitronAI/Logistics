<!-- Template: replace this first paragraph with one or two lines on what the app is. -->

A full-stack web app: React Router (server loaders and actions), React,
Tailwind and shadcn/ui, Drizzle ORM on SQLite, zod at the edges. Built by the
software factory: see `docs/agents/factory.md`.

## Commands

| Task         | Command                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| Install      | `npm install` (also installs the pre-commit hook), `pipx install semgrep`                                           |
| Database     | `npm run db:seed` (a fresh database: drops, migrates, seeds)                                                        |
| Dev server   | `npm run dev` (http://localhost:5173, sign in at `/login`)                                                          |
| Check all    | `npm run check`                                                                                                     |
| Tests        | `npm run test` (`npm run test:watch` while you work)                                                                |
| Mutation     | `npm run test:mutation` (grades the lines you changed)                                                              |
| Browser      | `npm run test:e2e` (Playwright smoke test of the host, own database)                                                |
| Explore      | `npm run test:explore` (Bombadil, nightly: `docs/agents/explore.md`)                                                |
| Package      | `npm run check:package` (build, `size-limit` budgets, `npm pack` check)                                             |
| Package docs | `npm run docs` (TypeDoc reference; `check:docs` validates it)                                                       |
| Changeset    | `npm run changeset` (a package change; `docs/agents/releasing.md`)                                                  |
| Schema       | `npm run db:generate` after editing `app/db/schema.ts`                                                              |
| Migrations   | `npm run check:migrations` (snapshot drift, data a new migration loses)                                             |
| Release      | `npm run release:nfr`, `release:mutation`, `release:react-matrix` (release PR only, `docs/agents/release-gates.md`) |
| Build, serve | `npm run build`, then `npm run start`                                                                               |
| Format       | `npm run format`                                                                                                    |

## Verification checks

Do these checks in this order before you report a change to `app/` as complete:

1. `npm run typecheck`
2. `npm run lint:boundaries`
3. `npm run test`
4. `npm run test:mutation`

Or run all four, plus formatting, oxlint, the module check, semgrep, the
package's size budgets and the Playwright suite against the built host, with
`npm run check`. CI runs the same command on every pull request, as the
`check` status check that `main` requires (`docs/agents/merge-policy.md`).

A new `lint:*` or `check:*` script in `package.json` joins `npm run check` by
its name (`scripts/check/steps.ts`). Do not edit the `check` script.

`npm run lint:oxlint` lints the whole repository with oxlint (`.oxlintrc.json`),
including the custom rules in `lint-rules/`.

The pre-commit hook refuses any file over 5000 tokens, including one you only
touched, so editing a large file means splitting it in the same change.

A schema change follows the `database-migrations` skill: schema, generated
migration and seed change together, in one pull request.

## Conventions

- Use only the words in [GLOSSARY.md](./GLOSSARY.md), in code and in the UI.
- Decisions live in an ADR in `docs/adr/`, not in a comment.
- Import a module only through its root files (`index.ts`, `index.server.ts`).
  Modules are deep modules: see [app/modules/README.md](./app/modules/README.md)
  before adding or importing one.
- Routes never import the database. `app/lib/services.server.ts` wires each
  module to the real database and clock.
- The review agent enforces [CODING_STANDARDS.md](./CODING_STANDARDS.md).

## When something breaks

| Symptom                                         | Cause                                                                                  |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| `tsc` reports every `./+types/*` import missing | Typegen has not run. Use `npm run typecheck`, which runs `react-router typegen` first. |
| "better-sqlite3's native binding is missing"    | npm skipped its install script. `npm rebuild better-sqlite3`; check `allowScripts`.    |
| `npm run db:seed` fails part-way                | A half-applied migration. `rm -f data.db*` and seed again: the database is disposable. |
| A page redirects to `/login`                    | No user in the session. Sign in at `/login` (development sign-in, seeded people).      |

## Agent docs

- `docs/agents/factory.md`: how an issue becomes a reviewed pull request.
- `docs/agents/merge-policy.md`: which changes need a careful human review,
  and when auto-merge is allowed.
- `docs/agents/issue-tracker.md`: where issues and specs live.
- `docs/agents/release-gates.md`: the gates only the release pull request runs.

### About agent-browser

agent-browser lets you drive a real browser through the app from the
terminal: open a page, click, and read the DOM back. Use it to check a change
that `typecheck` and `test` cannot see, and to answer a question about the
page yourself rather than asking the person you are working for. See
`docs/agents/agent-browser.md`.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues (gh CLI). See `docs/agents/issue-tracker.md`.
