import type { StoredDocument } from "@arun-orbitronai/analytics-dashboard";
import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "~/db/schema";
import { dashboards } from "~/db/schema";
import { DashboardError } from "./errors";
import { MAX_DOCUMENT_LENGTH } from "./save-request";

export type Db = BetterSQLite3Database<typeof schema>;
export type Clock = { now: () => Date };
type Deps = { db: Db; clock: Clock };
type Save = { document: unknown; expectedRevision: string | null };

/** The User's stored row, read in `db` or in a transaction. */
function readRow(db: Pick<Db, "select">, userId: number) {
  return db
    .select({ document: dashboards.document, revision: dashboards.revision })
    .from(dashboards)
    .where(eq(dashboards.userId, userId))
    .get();
}

/** A stored row as the framework sees it: its Revision is opaque text. */
function toStored(row: ReturnType<typeof readRow>): StoredDocument | null {
  return row
    ? { document: row.document, revision: String(row.revision) }
    : null;
}

/** The User's stored Dashboard document and its Revision, or `null`. */
function load({ db }: Deps, userId: number): StoredDocument | null {
  return toStored(readRow(db, userId));
}

/**
 * Saves the User's Dashboard document only if what is stored is still at
 * `expectedRevision` (`null`: nothing stored), and returns the new Revision
 * (ADR 0008). Otherwise throws a 409 carrying what is stored now. Reading the
 * Revision and writing run in one transaction, so two saves from the same
 * Revision cannot both land.
 */
function save(
  deps: Deps,
  userId: number,
  { document, expectedRevision }: Save
): { revision: string } {
  if (JSON.stringify(document).length > MAX_DOCUMENT_LENGTH) {
    throw new DashboardError("The Dashboard document is too large.", 413);
  }
  return deps.db.transaction((tx) => {
    const row = readRow(tx, userId);
    const stored = toStored(row);
    if ((stored?.revision ?? null) !== expectedRevision) {
      throw new DashboardError(
        "The Dashboard document was saved somewhere else since.",
        409,
        stored
      );
    }
    const revision = row ? row.revision + 1 : 1;
    const next = { document, revision, updatedAt: deps.clock.now() };
    tx.insert(dashboards)
      .values({ userId, ...next })
      .onConflictDoUpdate({ target: dashboards.userId, set: next })
      .run();
    return { revision: String(revision) };
  });
}

/** Each User's one Dashboard document, kept in SQLite with its Revision. */
export function createDashboardStore(db: Db, clock: Clock) {
  const deps: Deps = { db, clock };
  return {
    load: (userId: number) => load(deps, userId),
    save: (
      userId: number,
      document: unknown,
      expectedRevision: string | null
    ) => save(deps, userId, { document, expectedRevision }),
  };
}

export type DashboardStore = ReturnType<typeof createDashboardStore>;
