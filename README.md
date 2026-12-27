# Logistics

A starting point for a full-stack web app built by people and coding agents
together. It joins two things:

- **The app stack**: React Router with server loaders and actions, React,
  Tailwind and shadcn/ui, Drizzle ORM on SQLite, and zod at every edge.
- **The software factory**: GitHub Actions workflows that take an issue to a
  reviewed pull request, the skills the agents plan and build with, and the
  checks that hold every change to one standard.

`app/modules/tasks/` is a small worked example (sign in, list, add, complete
and delete tasks) that shows every rule in [CODING_STANDARDS.md](./CODING_STANDARDS.md).
Keep it as a reference or delete it once your first module exists.

## Run it

Needs Node.js 22 or later, npm 11, and [semgrep](https://semgrep.dev) for the checks.

```bash
npm install            # also installs the pre-commit hook
pipx install semgrep
npm run db:seed        # a fresh SQLite database with starting data
npm run dev            # http://localhost:5173, sign in at /login
```

## Check a change

```bash
npm run check          # format, oxlint, typecheck, boundaries, module tests, semgrep,
                       # tests (with axe), mutation testing on the lines your branch
                       # changed, size budgets, Playwright against the built host
npm run test:mutation  # the mutation testing step on its own
```

CI runs `npm run check` on every pull request. The pre-commit hook formats and
lints staged files and refuses any file over 5000 tokens.

## Start a new project from this template

1. **Copy it.** Use it as a GitHub template repository, or copy the folder and
   run `git init`. Change `name` and `description` in `package.json`.
2. **Name the domain.** Replace the first paragraph of `AGENTS.md` and the
   terms in `GLOSSARY.md` (the `domain-modeling` and `grill-with-docs` skills
   help).
3. **Keep or remove the example.** Delete `app/modules/tasks/`, its routes and
   its tables once your own module exists, or keep it as a reference.
   Removing tables means a migration (`database-migrations` skill).
4. **Set the factory up on GitHub** (see [docs/agents/factory.md](./docs/agents/factory.md)):
   - Actions secrets `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`) and
     `FACTORY_PAT` (fine-grained, this repository only);
   - the labels `agent:explore`, `agent:implement`, `agent:review`,
     `agent:implement-spec` and `hold`;
   - a ruleset on `main` that requires `check` and `pr-body`;
   - optionally the variable `FACTORY_AUTO_MERGE=true` and **Allow auto-merge**.

   The `wizard` skill can turn these steps into an interactive script.

5. **Point the issue tracker at your repo.** Run the `setup-issue-tracker` skill.
6. **Before real data:** replace the development sign-in
   ([ADR 0003](./docs/adr/0003-development-sign-in-until-real-authentication.md))
   and set `SESSION_SECRET` and `DATABASE_PATH` in the server's environment.

## How it is built

| File                                                         | What it holds                                         |
| ------------------------------------------------------------ | ----------------------------------------------------- |
| [AGENTS.md](./AGENTS.md)                                     | How to work in this repo: commands, checks, pointers  |
| [GLOSSARY.md](./GLOSSARY.md)                                 | The domain words                                      |
| [docs/adr/](./docs/adr/)                                     | Every product and design decision, and why            |
| [CODING_STANDARDS.md](./CODING_STANDARDS.md)                 | The rules the review agent enforces                   |
| [app/modules/README.md](./app/modules/README.md)             | How the deep modules are laid out                     |
| [docs/agents/merge-policy.md](./docs/agents/merge-policy.md) | Which changes need a careful human review             |
| [docs/agents/factory.md](./docs/agents/factory.md)           | Labels, secrets, the inbox, retry, pause and stop     |
| [.agents/skills/](./.agents/skills/)                         | Skills for planning, building, reviewing and the data |
| `.sandcastle/`                                               | Agent workflows, and a local Docker sandbox           |

What enforces what:

| Check                    | Enforces                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `lint:boundaries`        | Module entry points, no cycles, no database in routes, components or modules         |
| `lint:oxlint`            | Correctness and size rules, plus `sql/no-dynamic-raw` and `input/no-number-coercion` |
| `lint:semgrep`           | Modules take the clock and IDs from the caller                                       |
| `lint:modules`           | Every module has tests                                                               |
| `test` / `test:mutation` | Behaviour, on an in-memory database built from the real migrations                   |
| pre-commit hook          | Formatting, lint and the 5000-token file limit on staged files                       |

## The software factory

Work is planned in GitHub Issues: a spec, cut into tickets with blocked-by
links. An agent explores new issues, builds a ticket or a whole approved spec
(each run gets a fresh, seeded database), and a separate agent reviews every
pull request before a person merges it, or it merges itself when the merge
policy allows. Every factory pull request states its Merge Danger and the
cost of the agent run.

To run an agent on your own machine instead of in Actions, use the Docker
sandbox in `.sandcastle/` (`main.ts`, `interactive.ts`; copy `.env.example`
to `.env` first).
