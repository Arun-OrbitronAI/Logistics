import type { DashboardDocument } from "./document";

/**
 * A Dashboard document as its storage holds it, with its Revision. The
 * document is `unknown`: it may come from an older release, and the framework
 * reads and migrates it (ADR 0008).
 */
export type StoredDocument = { document: unknown; revision: string };

/**
 * Where a Product keeps each User's Dashboard document (ADR 0008). `save`
 * writes only if the stored Revision is still `expectedRevision` (`null`: the
 * User has never saved), and otherwise throws `StaleRevisionError`.
 */
export type PersistenceAdapter = {
  load(): Promise<StoredDocument | null>;
  save(
    document: DashboardDocument,
    expectedRevision: string | null
  ): Promise<{ revision: string }>;
};

/**
 * A save was refused: the document was saved somewhere else since. Carries
 * what is stored now, so the User can choose between the two.
 */
export class StaleRevisionError extends Error {
  readonly stored: StoredDocument;

  constructor(stored: StoredDocument) {
    super("The Dashboard document was saved somewhere else since.");
    this.name = "StaleRevisionError";
    this.stored = stored;
  }
}

/**
 * The Revision after `revision`: a count, so always different from it, even
 * when what is stored was written by something other than these adapters.
 */
function nextRevision(revision: string): string {
  const count = Number.parseInt(revision, 10);
  return String(Number.isSafeInteger(count) ? count + 1 : 1);
}

/** Reads and writes one stored value; the two shipped adapters share it. */
function compareAndSet(
  read: () => StoredDocument | null,
  write: (stored: StoredDocument) => void
): PersistenceAdapter {
  return {
    load: async () => read(),
    save: async (document, expectedRevision) => {
      const stored = read();
      // Nothing stored, even where something was, leaves nothing to conflict.
      if (stored && stored.revision !== expectedRevision) {
        throw new StaleRevisionError(stored);
      }
      const revision = stored ? nextRevision(stored.revision) : "1";
      write({ document: structuredClone(document), revision });
      return { revision };
    },
  };
}

/**
 * Keeps the Dashboard document in memory, for prototypes and tests. Starts
 * empty, or holding `document` at Revision "1".
 */
export function createMemoryAdapter(
  document?: DashboardDocument
): PersistenceAdapter {
  let stored: StoredDocument | null = document
    ? { document: structuredClone(document), revision: "1" }
    : null;
  return compareAndSet(
    () => stored && structuredClone(stored),
    (next) => {
      stored = next;
    }
  );
}

/**
 * Keeps the Dashboard document in `localStorage` under `key`, so it survives
 * a reload in the same browser.
 */
export function createLocalStorageAdapter(
  key: string,
  storage: Storage = globalThis.localStorage
): PersistenceAdapter {
  return compareAndSet(
    () => JSON.parse(storage.getItem(key) ?? "null") as StoredDocument | null,
    (stored) => storage.setItem(key, JSON.stringify(stored))
  );
}
