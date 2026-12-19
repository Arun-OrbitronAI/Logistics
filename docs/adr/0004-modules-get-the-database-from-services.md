# Modules get the database from services.server.ts

A module that stores data exports a `create<Name>(db, clock)` factory and
never imports the database connection. `app/lib/services.server.ts` is the
one place that passes in the real connection and the system clock; routes
import the wired-up module from there and never import `~/db` themselves.

A module's tests then pass `createTestDb()` and `fixedClock()` instead, so
every rule the module owns is tested on a real, fresh database at a fixed
moment, and a route cannot grow its own queries next to the module's.

## Considered Options

- **Modules import `~/db` directly.** Simpler, but their tests would share one
  file database and the real clock.
- **Routes query the database.** Splits a feature's rules between the route
  and the module, and the module's tests stop covering what the page shows.

## Consequences

`lint:boundaries` enforces both sides: `modules-no-db-connection` and
`routes-no-db`. Each new module adds one line to `services.server.ts`.
