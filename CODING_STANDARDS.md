# Coding standards

The review agent enforces every rule here. Each rule names what else enforces
it. The examples come from `app/modules/tasks/`, the worked example.

## Modules

### Code in a module takes its outside world from the caller

Code in `app/modules/` does not read the clock, make IDs or open the
database itself. The caller passes them in: a module that reads the database
exports a `create<Name>(db, clock)` factory, and `app/lib/services.server.ts`
wires it to the real ones. A function that calls `Date.now()` cannot be
tested at a fixed moment; one that imports `~/db` cannot be tested on a fresh
database.

```ts
// Bad
export function create(ownerId: number, title: string) {
  return db.insert(tasks).values({ ownerId, title, createdAt: new Date() });
}

// Good
export function createTaskStore(db: Db, clock: Clock) { … clock.now() … }
```

Enforced by: `npm run lint:semgrep` (`module-reads-clock-or-makes-ids`).

### Use the glossary's words

Name things in code and in the UI with the words in
[GLOSSARY.md](./GLOSSARY.md). If the glossary says Task, do not write `todo`,
`item` or `ticket`. A thing with two names is two things to the next reader.

### Tests go through the module's entry points

A module's tests import its root files (`index.ts`, `index.server.ts`),
never a file in `lib/`. A change inside the module then leaves its tests
alone.

Enforced by: `npm run lint:boundaries` (`tests-through-entrypoints`).

### Arrange tests through the module under test

Test setup calls the module's own functions: `store.create(...)`, not an
`insert` into its table. When the function a test needs does not exist, add
it to the module. Database tests use `createTestDb()` from `~/test/setup`, a
fresh in-memory database built from the real migrations, and a
`fixedClock()`.

### A route does not query data a module owns

A route asks the module for its data and never imports `~/db`, `drizzle-orm`
or `better-sqlite3`. A query in a loader splits the feature's rules across
two files, and the module's tests stop covering what the page shows.

Enforced by: `npm run lint:boundaries` (`routes-no-db`,
`components-no-db-connection`, `server-code-no-components`).

### A split the token check forced is in scope

The pre-commit hook refuses a commit that touches a file over 5000 tokens, so
a one-line fix to an oversized file arrives with a split. The split belongs
to the ticket. Review it as a move: the code arrives unchanged in its new
home, and the new files follow every rule here.

Enforced by: `.husky/pre-commit` (`scripts/check-file-tokens.js`).

## Input and failure

### Parse untrusted input with a schema, at the edge

Form data, search parameters, route params and request bodies go through a
zod schema once, in the loader or action, before any value reaches a module.
After that the value has a type and nothing checks it again. Coerce through
the schema, never `Number()`: `Number("")` is `0`.

```ts
// Bad
const taskId = Number(formData.get("taskId"));

// Good
const { taskId } = z
  .object({ taskId: z.coerce.number().int().positive() })
  .parse(raw);
```

Enforced by: `npm run lint:oxlint` (`input/no-number-coercion`).

### Fail with a thrown response, not a return value

A loader or action that cannot continue throws, so the route has one success
path. A module throws its own error class with a status (`TaskError`);
`orThrowResponse` in `app/lib/http.server.ts` turns it into a response. Only
a form error the person can fix is returned, as `{ errors }`.

```ts
orThrowResponse(() => taskStore.complete(actor, taskId)); // 403, 404 or 409
```

### Check permission in the action, not only the loader

A loader guard does not protect an action: they are separate requests. Every
action calls `requireUser`, and the module checks the rule itself
(`canChangeTask`) on every write.

## Data

### Wrap related writes in a transaction

Writes that must all land, or none, go in one `db.transaction`. So does a
read that decides a write, as `create` counts open tasks before inserting.
Otherwise a half-done change invents a state nothing knows how to read.

### Do not read from the database in a loop

One query per item is N+1 queries. Use a join or one query with `inArray`.

### Paginate anything that can grow

If the row count grows with the life of the product, the query has a `limit`
and the page has a way to the next page, as `listForOwner` does with
`PAGE_SIZE`. Fine on seed data is not fine on real data.

### Soft-delete anything a person can point at

If another row references it or a person can link to it, mark it deleted
(`deletedAt`) and filter it out on read. Never `delete` it.

### Enumerations live in the schema file

A status a query or a rule compares against is a constant in
`app/db/schema.ts` (`TaskStatus.Done`), not a string literal repeated across
files.

### Change the schema with a migration and the seed

Every schema change is a generated migration in `drizzle/` plus the matching
change to `scripts/seed.ts`, in the same pull request. Follow the
`database-migrations` skill. Never edit a migration that has been merged.

Enforced by: the merge policy (a schema change is a one-way door).

### Use the query builder, not raw SQL

Queries go through Drizzle's builder or the `sql` template tag, which
parameterises values. `sql.raw()` takes only a static string.

Enforced by: `npm run lint:oxlint` (`sql/no-dynamic-raw`).

### Keep secrets on the server

Anything the browser can read is public. A secret is read from
`process.env` only in a `.server.ts` file, and production refuses to start
without it, as `session.server.ts` does for `SESSION_SECRET`.

## Rendering

### Rendering only works out what to show

A component's render works out its output from props and state, and does
nothing else. Saving, reading the clock and making an ID happen in an action,
an event handler or an effect. React may render twice for one change.

### Key a form by the record it edits

A form that keeps what was typed in `useState` keeps it when the record under
it changes. Give it a `key` of the record's id.

```tsx
return <TaskEditor key={task.id} task={task} />;
```

### Client and server share one normalisation

When the server trims or measures a value before it stores it, the client
uses the same function before it compares or counts. Put it in a module's
client-safe entry point: the tasks form counts with `normalizeTitle`, the
function `titleSchema` applies on the server.

### Derive, do not store

A value that can be worked out from state you already hold is worked out each
time it is shown. A stored copy is a second thing that must agree with the
first, and one day it will not.

```tsx
// Bad
const [count, setCount] = useState(rows.length);

// Good
const count = rows.length;
```

## Decisions

### A decision lives in an ADR, not a comment

A comment says what a piece of code is for. A product or design decision,
and why, goes in an ADR in `docs/adr/`, and the code names it (`ADR 0001`).
When a diff touches a comment that records a decision, write the ADR if the
decision still stands, replace the comment with a pointer to it, and name both
in the PR.

An accepted ADR changes in place when a later change refines it: edit the
text so it stays true, and add a dated line under `## Amendments` saying what
changed, why, and in which pull request. A change that reverses the decision
gets a new ADR that supersedes the old one.
