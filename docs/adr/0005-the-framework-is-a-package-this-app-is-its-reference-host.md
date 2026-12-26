# The framework is a package; this app is its reference host

The analytics dashboard framework is built in this repo as a publishable
package that any OrbitronAI Product installs, with no dependency on a backend:
a Product hands it adapters for storage, Role checks and Widget data. The
full-stack app in this repo is not the framework but its first Product. It
wires those adapters to SQLite, the seeded Users and demo Widgets, so the
framework is tested end to end through a real host.

## Considered Options

- **A module inside the app, extracted later.** Faster to start, but the
  module would lean on the app's database, routes and styles, and extraction
  becomes a rewrite.
- **A library-only repo.** Keeps the package pure, but leaves nothing to drive
  through a browser and no proof that the adapters fit a real backend.

## Consequences

The package may not import from `app/`; the host imports the package as any
other Product would.
