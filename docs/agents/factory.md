# The software factory

Seven GitHub Actions workflows take an issue to a reviewed pull request with no
person labelling a ticket. Each agent is Claude Code, run by a small
Sandcastle script in `.sandcastle/agent-workflows/`. The agent never holds a
GitHub token: the steps before and after it read, push, open pull requests and
move labels with `FACTORY_PAT`.

Why the spec label is the only approval: see
[ADR 0002](../adr/0002-the-spec-label-is-the-approval-merges-pace-the-chain.md).

## How tickets flow

```text
issue opened by OWNER/MEMBER/COLLABORATOR, not a sub-issue of a spec
  └─ agent-intake.yml ──agent:explore──► agent-explore.yml
       ├─ easy call ──agent:implement──► agent-implement.yml ──► draft PR
       └─ otherwise ──needs-a-human──► stop: a person decides

spec labelled agent:implement-spec  (a person, once per spec)
  └─ agent-implement-spec.yml: builds each ready sub-issue ──► draft PR
       ▲                                     │
       └──── a PR merges into main ◄─────────┘   ("Closes #n" closes the ticket)

every factory PR ──agent:review──► agent-review.yml
  └─ fixes, verdict, ready for review, then auto-merge or "a human must merge"
```

| Workflow                   | Starts on                                                                         |
| -------------------------- | --------------------------------------------------------------------------------- |
| `agent-intake.yml`         | an issue is opened                                                                |
| `agent-explore.yml`        | `agent:explore` on an issue                                                       |
| `agent-implement.yml`      | `agent:implement` on an issue                                                     |
| `agent-review.yml`         | `agent:review` on a pull request                                                  |
| `agent-implement-spec.yml` | `agent:implement-spec` on a spec, a merge into `main`, or the Run workflow button |
| `agent-update-branch.yml`  | a merge into `main`, the end of a build or review run, or the Run workflow button |
| `nightly-main.yml`         | 03:00 UTC every night, or the Run workflow button                                 |

## Keeping pull requests current

Every merge into `main` can leave the factory's other open pull requests
behind it or in conflict with it, and GitHub runs no check or review on a pull
request in conflict. `agent-update-branch.yml` merges `main` into each open
pull request from an `agent/` branch that is behind it:

- a clean merge is pushed as it is. If the pull request still carries
  `agent:review`, its review never ran, so the label goes on again;
- a conflict goes to an agent (`.sandcastle/agent-workflows/update-branch/`),
  which keeps both sides' intent and passes `npm run check` without mutation
  testing: CI runs that on the pushed merge, and `main` requires it. The
  workflow checks the merge, pushes it, and asks for a review again;
- a conflict the agent cannot settle, or a run that fails or takes over 30
  minutes, gives the pull request `needs-a-human` and `agent:blocked`.

It skips a pull request labelled `agent:in-progress`, `agent:blocked` or
`hold`; the end of the agent run that held it starts the workflow again. It
also skips one labelled `needs-a-human`, which waits on a person: once they
take the label off, the next merge into `main` or agent run picks it up.

A new guard joins `npm run check` by its name alone, as a `lint:*` or
`check:*` script (`scripts/check/steps.ts`), so two pull requests that each
add one do not conflict on a shared line.

A nightly check of `main` reverts a merge that broke it and pauses the
chain: see [nightly-main.md](./nightly-main.md). Bombadil explores the host
nightly and on the release pull request: see [explore.md](./explore.md).

`ready-for-agent`, which the planning skills put on specs and tickets, starts
nothing.

## Your inbox

Everything the factory is waiting on a person for carries `needs-a-human`.
List it with `gh issue list --label needs-a-human` and
`gh pr list --label needs-a-human`, or filter this repository's Issues and
Pull requests tabs by that label.

| Item           | Put there by | Needs from you                                                                                                                                                      |
| -------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| an issue       | explore      | a decision. Its findings comment says what to decide. Answer on the issue, then add `agent:implement` to build it (`agent:implement-spec` for a spec), or close it. |
| a pull request | review       | a review and a merge. The verdict's `## Merge` section says why it could not merge itself. Merging closes its ticket and moves the spec chain along.                |

Take `needs-a-human` off an issue once you have decided. A pull request leaves
the inbox when it merges or closes. While it carries `needs-a-human`,
`agent-update-branch.yml` does not merge `main` into it, so it can fall behind
`main` or into conflict with it: merge `main` in yourself, or take the label
off and the next run does. To hand it back, answer its findings, take the
label off, and add `agent:review` if it should be reviewed again.

## The intake rule

When an issue is opened, `agent-intake.yml` adds `agent:explore` if both are
true:

- its author's `author_association` is `OWNER`, `MEMBER` or `COLLABORATOR`;
- it is not a sub-issue of a spec. The job waits 30 seconds first, because
  `to-tickets` links a ticket to its spec just after creating it.

Anyone else's issue gets no label. A person reads it and labels it
`agent:explore` by hand if the factory should take it.

A spec opened by a collaborator is not a sub-issue, so intake explores it too.
Explore usually stops it at `needs-a-human`.

## The spec chain

A ticket is **ready** when it is an open sub-issue of an open spec labelled
`agent:implement-spec`, and:

- every issue it is blocked by (GitHub's native blocked-by links) is closed;
- no open pull request would close it;
- it has none of `hold`, `agent:blocked` or `agent:in-progress`.

Ready tickets are built in the spec's sub-issue order. A ticket is done only
when its pull request **merges**. The workflow never closes a ticket. While a
ticket's pull request is open, the ticket waits, and so do the tickets it
blocks.

Caps:

- **no cap on tickets building** at once: every ready ticket builds, each on
  its own GitHub-hosted runner. Set the repo variable `FACTORY_MAX_BUILDING`
  to a positive number to cap it. Beyond the account's concurrent-job limit,
  builds queue;
- **no daily cap** on chain runs. The chain stops when nothing is ready;
- **no cron**. To add one, see the comment on `on:` in
  `agent-implement-spec.yml`.

The job summary of every chain run lists each open ticket and why it is or is
not building.

## Acceptance tests

Each chain ticket can get its acceptance tests before it is built: the
acceptance step (`.sandcastle/agent-workflows/acceptance/acceptance.ts`, with
`TICKET` set) has an agent write them at the spec's seams, refuses any test
that already passes, and commits them with a manifest in
`.sandcastle/acceptance/`. `npm run lint:acceptance`, run by `npm run check`,
fails any later implement or review commit that changes them. See
[ADR 0015](../adr/0015-a-tickets-acceptance-tests-are-written-before-it-is-built-and-fixed-after.md).

The step runs in `agent-implement-spec.yml` between "Open the branch" and
"Build the ticket". That file is in `.github/`, so a person adds the step
(ADR 0014). Until then, no ticket gets acceptance tests, and the guard
passes.

## Labels

Create the first five labels once, by hand: a workflow cannot create the
label that starts it, and nothing creates `hold`. The workflows create the
other labels the first time they need them.

| Label                  | Created by | Put on by                         | Does                                              |
| ---------------------- | ---------- | --------------------------------- | ------------------------------------------------- |
| `agent:explore`        | a person   | intake, or a person               | starts explore                                    |
| `agent:implement`      | a person   | explore (easy call), or a person  | starts implement                                  |
| `agent:review`         | a person   | implement, the chain, or a person | starts review                                     |
| `agent:implement-spec` | a person   | a person, on a spec               | approves the spec; starts the chain               |
| `hold`                 | a person   | a person, on a ticket             | the chain skips the ticket                        |
| `agent:in-progress`    | workflow   | workflow                          | marks a ticket or PR an agent is working on       |
| `agent:blocked`        | workflow   | workflow, when a run fails        | parks it; its comment says how to retry           |
| `needs-a-human`        | workflow   | explore, or review                | waits for a person: see [Your inbox](#your-inbox) |

## Secrets and variables

| Name                      | Kind             | What                                                                                                                                                                                                 |
| ------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE_CODE_OAUTH_TOKEN` | Actions secret   | The agent's token, from `claude setup-token`. Only the agent steps get it.                                                                                                                           |
| `FACTORY_PAT`             | Actions secret   | A fine-grained PAT on this repository only: Issues, Pull requests, Contents, Workflows and Actions, read and write. Every step that calls GitHub uses it, and no agent step. Set an expiry reminder. |
| `FACTORY_AUTO_MERGE`      | Actions variable | `true` turns auto-merge on. Unset or anything else: a human merges every pull request.                                                                                                               |

The PAT is needed because the built-in `GITHUB_TOKEN` cannot open a pull
request by default, cannot `--attach` images, and adds labels that start no
workflow. Comments posted with it appear as the PAT's owner. The factory's
status lines carry a hidden `<!-- factory:status -->` so the agents skip them.

## Auto-merge

Off by default. After the verdict, `agent-review.yml` runs
`gh pr merge --auto --merge` only if all of these are true:

- the repo variable `FACTORY_AUTO_MERGE` is `true`;
- the verdict is PASS on both axes, and the review's fixes went to this pull
  request, not to a fallback branch;
- the pull request body's Merge Danger says `**Door:** two-way`;
- the diff touches no one-way door: no schema, migration, session, permission,
  secret or money code (the `ONE_WAY_PATHS` and `ONE_WAY_LINES` patterns in
  `agent-review.yml`), and nothing in `.github/`, `.claude/` or `.agents/`;
- a ruleset on `main` requires status checks, so `--auto` waits for CI.

Otherwise the verdict's `## Merge` section says a human must merge, and why,
and the pull request gets `needs-a-human`.

Auto-merge also needs **Allow auto-merge** on in the repository settings, and
a ruleset on `main` that requires `check` and `pr-body`.

## Cost and screenshots

Each agent script reads Claude Code's `result` event through Sandcastle's
`onAgentStreamEvent` hook (`.sandcastle/agent-workflows/shared/cost.ts`) and
adds up both passes where there are two. The workflow writes
`Agent run cost (from the run): $X.XX estimated` into the PR body, the review
verdict, the explore comment and the job summary. It is Claude Code's
API-priced estimate, also on a subscription.

The agent saves screenshots to `/tmp/evidence/`, and the workflow uploads them
with `gh … --attach`.

## Retry

Each run takes its trigger label off, so putting the label back on retries:
`agent:explore`, `agent:implement` or `agent:review`. For a chain ticket, take
`agent:blocked` off.

If a run was cancelled and left `agent:in-progress` on a ticket, take the
label off by hand. Until then the chain counts the ticket as building.

## Pause or stop

| To                          | Do                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------- |
| hold one chain ticket back  | add `hold` to it; remove `hold` to put it back                                      |
| stop the chain for a spec   | take `agent:implement-spec` off the spec; running builds finish                     |
| stop auto-merge             | unset `FACTORY_AUTO_MERGE`, or set it to anything but `true`                        |
| pause one workflow          | `gh workflow disable agent-intake.yml` (or any other); `gh workflow enable` resumes |
| stop the whole factory now  | disable all six agent workflows, and cancel running runs in the Actions tab         |
| make sure nothing can write | revoke `FACTORY_PAT`                                                                |

Closing a factory pull request without merging it puts its ticket back in the
chain's queue. Add `hold` to the ticket first if it should wait.
