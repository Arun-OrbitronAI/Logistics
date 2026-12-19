# The spec label is the approval; merges pace the chain

No person labels a ticket. A person approves a whole spec once, by putting
`agent:implement-spec` on it, and the factory then builds the spec's tickets
(its sub-issues) in the order their native blocked-by links allow. A ticket is
done only when its pull request merges and `Closes #<ticket>` closes it, so a
ticket starts only once its blockers' code is on `main`, and each merge into
`main` is what starts the next run of the chain. The spec was reviewed when it
was written; the merge is where a person still looks at each ticket.

## Considered Options

- **The original course chain**: close a ticket as soon as its draft pull request
  opens, start the next run at once, and run every 15 minutes on a clock. It
  is fast, but the next ticket is built on a `main` that does not have its
  blocker's code yet, and a pull request closed without merging leaves its
  ticket closed for good.
- **A label on every ticket** (`agent:implement`, or `ready-for-agent` as a
  trigger). A person gets a say on each ticket, but that is the manual step
  the factory exists to remove, and the spec already carried that review.
- **A decompose step that writes its own `spec:<n>` tickets.** This template's
  `to-tickets` already writes sub-issues with blocked-by links, so the spec
  would be cut into tickets twice.

## Consequences

- The chain moves only as fast as people merge. It is also capped: at most 2
  tickets building at once, and at most 10 runs that build in a day.
- Closing a factory pull request without merging it puts its ticket back in
  the queue. Add `hold` to the ticket first if it should wait.
- Taking `agent:implement-spec` off a spec stops new builds for it. Builds
  already running finish.
