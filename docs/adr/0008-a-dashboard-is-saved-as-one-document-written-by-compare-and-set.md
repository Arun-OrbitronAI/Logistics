# A Dashboard is saved as one document, written by compare-and-set

The framework saves each User's whole Dashboard as one JSON document, carrying
its own `schemaVersion`, through a `PersistenceAdapter` with two methods:
`load()` and `save(document, expectedRevision)`. A save succeeds only if the
stored revision, an opaque string, still matches the one it started from;
otherwise the adapter throws `StaleRevisionError` and the User chooses between
the stored document and their own. This keeps the interface every Product
implements down to two methods with no knowledge of the document's shape, and
makes writes from two devices safe without merging (NFR-3, NFR-5).

## Considered Options

- **One document per Tab.** Smaller conflicts, but Tab order lives above the
  Tabs, so a reorder or a delete touches several records at once and needs a
  transaction most backends don't offer cheaply.
- **An operations interface** (`createTab`, `movePlacement`, …). Every Product
  would implement each operation and learn the document's shape.
- **Last write wins.** Silently drops the other device's changes.
- **Merging (CRDT or field-level).** More machinery than v1 needs.
- **A reference REST adapter (PRD §12).** Any endpoint shape would assume a
  backend. The framework ships in-memory and localStorage adapters instead,
  as defaults a Product may replace with its own (ADR 0005), and the
  reference host's SQLite adapter is the example of a remote one.

## Consequences

Two devices editing different Tabs still conflict. The framework, not the
adapter, owns migrating an older document forward, and opens one from a newer
release read-only. The full contract is in the resolution of the "Design the
persistence contract" ticket (issue #7).

## Amendments

- 2026-12-29, PR #94: the document is loaded again when its User comes back
  to the page, not only once. One saved elsewhere is shown at once when no edit
  is waiting; with one waiting, the User chooses as before, and is told which
  Tabs were deleted or added. A Tab chosen is not an edit, so it never brings
  up the choice there. Polling and live push stay out: both cost requests while
  nobody is looking.
