# Saving

[README](../README.md) · Guides: [Getting started](getting-started.md) · [Widgets](widgets.md) · [Base Widgets](base-widgets.md) · [Saving](saving.md) · [Roles, Templates and Tabs](roles-templates-and-tabs.md) · [Theming and language](theming-and-language.md)

The `Dashboard` loads the User's Dashboard document through its `adapter`
when it mounts, and saves it back once the User pauses editing for a second
(ADR 0008). A `PersistenceAdapter` has two methods:

```ts
type PersistenceAdapter = {
  load(): Promise<{ document: unknown; revision: string } | null>;
  save(
    document: DashboardDocument,
    expectedRevision: string | null
  ): Promise<{ revision: string }>;
};
```

`load` resolves to `null` when the User has never saved; the Dashboard then
starts with one Tab and saves it only once the User edits it. A document a
newer release saved opens read-only, with a notice: its Tabs and Placements
show, no edit is accepted and nothing is saved over it. The Revision is
an opaque string the adapter makes. `save` writes only if the stored Revision
is still `expectedRevision` (`null`: nothing stored), and otherwise throws
`new StaleRevisionError({ document, revision })` with what is stored now, or
`new StaleRevisionError(null)` when nothing is stored but a Revision was
expected; the User then chooses _Use the saved Dashboard_ or _Keep mine_
(only _Keep mine_ when nothing can be shown). Any other failure
is retried, waiting one second and then twice as long each time, up to 30
seconds, for as long as the page is open; the status line offers _Retry now_ meanwhile.
While an edit is not saved, the browser warns before the page goes.

When the User comes back to the page's window or browser tab, the Dashboard
calls `load` again. If the Revision has changed and every edit here is saved,
it shows the stored document, keeping the Tab shown, and says it was updated.
With an edit not saved it asks which to keep, naming the Tabs deleted or added
elsewhere. A `load` that fails then is ignored. Two windows side by side do
not update each other until their User comes back to one.

`createMemoryAdapter(document?)` keeps the document in memory, for
prototypes and tests. `createLocalStorageAdapter(key, storage?)` keeps it in
`localStorage` under `key`; a value there it did not write loads as a
document no release reads, so the Dashboard is not loaded and a save over it
waits for _Keep mine_. A Product replaces either with its own adapter to
store each User's document on its server.

## A server adapter

A Product stores each User's document on its own server with an adapter of
its own. The server keeps the Revision beside the document and compares it
in the same write; here a refused write answers 409 with what is stored now:

```ts
import {
  type PersistenceAdapter,
  StaleRevisionError,
} from "@arun-orbitronai/analytics-dashboard";

export const serverAdapter: PersistenceAdapter = {
  async load() {
    const response = await fetch("/api/dashboard");
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Load failed: ${response.status}`);
    return response.json();
  },
  async save(document, expectedRevision) {
    const response = await fetch("/api/dashboard", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ document, expectedRevision }),
    });
    if (response.status === 409) {
      throw new StaleRevisionError(await response.json());
    }
    if (!response.ok) throw new Error(`Save failed: ${response.status}`);
    return response.json();
  },
};
```

The reference host in this repository does the same over its own resource
routes, backed by SQLite.

## The document's shape

The Dashboard document carries a `schemaVersion` (`SCHEMA_VERSION`). Any
change to its shape is a breaking change, released as a new major version
(while the package is `0.x`, a new minor), and the changelog says so. A
release reads every older shape and migrates a stored document when it loads
it; a document a newer release saved opens read-only, as above.
