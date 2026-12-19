# Modules

Each folder in `app/modules/` is a **deep module**: a lot of behaviour behind a small interface.

```
app/modules/
  <name>/
    index.ts          ← an entry point (public). Import this from outside.
    index.server.ts   ← another entry point. A module may expose several.
    lib/              ← implementation: private, free to import each other.
    tests/            ← tests + fixtures: private, test through the entry points.
```

Copy `example/` to start a new module. `tasks/` shows a module that stores
data: a client-safe `index.ts` (rules, the shared normalisation, its error
class) and an `index.server.ts` that exports `createTaskStore(db, clock)`.

**Import only through a module's entry points (its root files).** Anything in a subfolder is private, whatever the folder is called.

**Don't write barrel files.** Expose several small entry points instead of re-exporting a whole subtree through one `index.ts`.

## The rules

Enforced by dependency-cruiser (`.dependency-cruiser.cjs`). Run `npm run lint:boundaries`, or `npm run check` for typecheck + boundaries + tests.

1. **Entry-point boundary.** Code outside a module (routes, `app/lib`, other modules) imports only that module's root files, never anything in its subfolders.
2. **Intra-module freedom.** A module's own files import each other freely.
3. **Tests through the entry points.** Files in `<module>/tests/` import any module's entry points and their own `tests/` fixtures, never any module's subfolder internals, not even their own. Nothing outside `tests/` may import from it.
4. **No cycles.** No dependency cycles anywhere in `app/`.
5. **No database connection in a module.** A module that stores data exports a
   `create<Name>(db, clock)` factory; `app/lib/services.server.ts` passes the
   real connection in, tests pass `createTestDb()` (ADR 0004). Importing types
   from `drizzle-orm` and `~/db/schema` is fine.
6. **No database in routes or components.** Routes ask a module, through
   `services.server.ts`; components get data from their route's loader.

Modules are flat: one level of folders under `app/modules/`. A module may not contain another module.
