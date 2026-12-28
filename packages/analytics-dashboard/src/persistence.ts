import type { DashboardDocument } from "./document";

/**
 * A Dashboard document as its storage holds it, with its Revision. The
 * document is `unknown`: it may come from an older release, and the framework
 * reads and migrates it (ADR 0008).
 */
export type StoredDocument = {
  /** The Dashboard document, as stored. */
  document: unknown;
  /** The opaque Revision the adapter wrote it with. */
  revision: string;
};

/**
 * Where a Product keeps each User's Dashboard document (ADR 0008). `save`
 * writes only if the stored Revision is still `expectedRevision` (`null`:
 * nothing is stored), and otherwise throws `StaleRevisionError`. That
 * includes nothing stored where a Revision was expected: a Dashboard deleted
 * elsewhere is never silently saved back.
 */
export type PersistenceAdapter = {
  /** Answers what is stored for the User, or `null` when nothing is. */
  load(): Promise<StoredDocument | null>;
  /**
   * Writes the document if the stored Revision is still `expectedRevision`,
   * and answers the new Revision; otherwise throws `StaleRevisionError`.
   */
  save(
    document: DashboardDocument,
    expectedRevision: string | null
  ): Promise<{ revision: string }>;
};

/**
 * A save was refused: the document was saved, or deleted, somewhere else
 * since. Carries what is stored now (`null`: nothing), so the User can choose.
 */
export class StaleRevisionError extends Error {
  /** What is stored now, or `null` when nothing is. */
  readonly stored: StoredDocument | null;

  constructor(stored: StoredDocument | null) {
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
      if ((stored?.revision ?? null) !== expectedRevision) {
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
 * What `localStorage` holds under a key: nothing, what these adapters wrote,
 * or a value they did not write. That last is a stored document no release
 * reads, at the empty Revision, so a save over it is refused until the User
 * chooses to keep theirs.
 */
function parseStored(value: string | null): StoredDocument | null {
  if (value === null) return null;
  const stored = parseJson(value) as Partial<StoredDocument> | null;
  return typeof stored?.revision === "string"
    ? (stored as StoredDocument)
    : { document: value, revision: "" };
}

/** `value` parsed, or `undefined` when it is not JSON. */
function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    // Not JSON: these adapters did not write it.
  }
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
    () => parseStored(storage.getItem(key)),
    (stored) => storage.setItem(key, JSON.stringify(stored))
  );
}
