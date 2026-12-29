# The host's Widget data is read as the signed-in User

The reference host serves Widget data from a resource route, and every read
names the signed-in User. The module that owns the data decides what that
User may see, with the rule it already has: the tasks module counts every
User's tasks for an Admin, and only their own for a Member, as its pages do.
The dashboards module passes the User on, and adds only the Roles rule that
decides which Widgets the User may see at all: a Widget their Roles do not
permit answers 403 (ADR 0022).

The same StatCard shows an Admin and a Member different figures, so its data
also carries a note saying whose tasks it counts, and that the count is the
same on every Tab.

A table Widget has no pages (the DataTable shows every row it is given), so a
read that can grow stops at a limit and the Widget's title says so: Tasks by
User is the 50 Users with most open tasks.

## Considered Options

- **Every signed-in User sees every User's counts.** What the first build
  did. A Member read other Users' names and figures on the Dashboard that the
  tasks page would not show them.
- **Count only the signed-in User's tasks, for an Admin too.** One rule fewer,
  but Tasks by User would always be one row, and an Admin may already reach
  any User's task.
- **Hide Tasks by User from Members.** Which Widgets a User may see is for
  Roles and `canAccessWidget` (ADR 0009), not for the access level, and the
  totals would still have counted every User.
- **Paging in the DataTable.** The framework's DataTable has no pagination by
  decision; a host that needs more rows builds its own Widget (ADR 0006).

## Consequences

- `taskStore.counts` and `countsByOwner` take the actor, and have a column in
  the access-rule table (`app/test/access-rules.test.ts`).
- The access level now decides what a Widget's data holds, so GLOSSARY.md no
  longer says it decides nothing on the Dashboard. It still does not decide
  which Widgets a User may see.
- A new host Widget that reads another module's data takes the actor too.

## Amendments

- 2026-12-28, PR #80: the dashboards module now refuses a Widget the User's
  Roles do not permit, with the same `canAccessWidget` the page asks, so the
  rule that hides a Widget also guards its data (ADR 0022). It said the
  module added no rule of its own, when the host had no Roles.
- 2026-12-29, PR #92: the two StatCards say whose tasks they count. An Admin's
  6 beside a Member's 2 read as a mismatch.
