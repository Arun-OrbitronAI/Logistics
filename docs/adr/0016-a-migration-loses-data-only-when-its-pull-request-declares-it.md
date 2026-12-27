# A migration loses data only when its pull request declares it

`npm run check:migrations`, part of `npm run check`, applies each migration a
pull request adds to a seeded database and fails when a table, column, row or
stored value disappears (ticket #54). A loss is allowed only when the pull
request body names it under a `## Data loss` heading, one bullet per table or
column, with why:

```markdown
## Data loss

- `users.role`: replaced by access_level, copied first
- `sessions`: nobody reads it any more
```

A bullet that names a table covers the table and its rows; one that names
`table.column` covers the column and its values. The check re-runs when the
body is edited, so adding the declaration turns it green without a new commit.

## Considered Options

- **Never let a migration lose data.** A rename that SQLite can only do by
  rebuilding a table, or a column that is truly dead, would need a person to
  bypass a required check.
- **Declare the loss in a file in the commit.** The body is where a reviewer
  already reads what a pull request does, and its Merge Danger section
  already names one-way doors.

## Consequences

Under ADR 0014 a pull request that declares a loss can still merge itself: the
declaration makes the loss deliberate and visible, not reviewed. When the
app holds real data, a declared loss should need a person.
