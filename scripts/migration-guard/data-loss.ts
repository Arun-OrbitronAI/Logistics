// Applies migrations to a seeded SQLite database and reports every table,
// column, row or stored value that a migration takes away.
// `scripts/check-migrations.ts` runs it on the migrations a pull request adds.
import Database from "better-sqlite3";

export type Migration = { tag: string; sql: string };

export type Loss = {
  migration: string;
  kind: "table" | "column" | "rows" | "values";
  /** `table` for a table or its rows, `table.column` for a column or its values. */
  subject: string;
  detail: string;
};

type Db = Database.Database;
type ColumnInfo = {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
};
type ForeignKey = { table: string; from: string; to: string | null };
type TableState = { rows: number; values: Map<string, number> };
type DbState = Map<string, TableState>;

const ROWS_PER_TABLE = 3;
const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

/** Splits a migration the way Drizzle's migrator does. */
function statements(sql: string): string[] {
  return sql
    .split("--> statement-breakpoint")
    .map((part) => part.trim())
    .filter(Boolean);
}

function apply(db: Db, migration: Migration) {
  try {
    db.transaction(() => {
      for (const statement of statements(migration.sql)) db.exec(statement);
    })();
  } catch (error) {
    throw new Error(
      `Migration ${migration.tag} fails on a seeded database: ${(error as Error).message}`
    );
  }
}

function tableNames(db: Db): string[] {
  return (
    db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      )
      .all() as { name: string }[]
  ).map((row) => row.name);
}

const columnsOf = (db: Db, table: string) =>
  db.prepare(`PRAGMA table_info(${quote(table)})`).all() as ColumnInfo[];

const foreignKeysOf = (db: Db, table: string) =>
  db.prepare(`PRAGMA foreign_key_list(${quote(table)})`).all() as ForeignKey[];

/** Parents before children, so every foreign key can point at a real row. */
function parentsFirst(db: Db, tables: string[]): string[] {
  const ordered: string[] = [];
  const visiting = new Set<string>();
  const visit = (table: string) => {
    if (ordered.includes(table) || visiting.has(table)) return;
    visiting.add(table);
    for (const key of foreignKeysOf(db, table)) {
      if (key.table !== table && tables.includes(key.table)) visit(key.table);
    }
    ordered.push(table);
  };
  for (const table of tables) visit(table);
  return ordered;
}

function syntheticValue(column: ColumnInfo, serial: number): unknown {
  const type = column.type.toUpperCase();
  if (/CHAR|CLOB|TEXT/.test(type)) return `seed-${column.name}-${serial}`;
  if (/REAL|FLOA|DOUB/.test(type)) return serial + 0.5;
  if (type.includes("BLOB")) return Buffer.from(`seed-${serial}`);
  return serial;
}

/**
 * Whether SQLite fills the column itself: an INTEGER primary key alone, not
 * one column of a composite key.
 */
const isRowId = (column: ColumnInfo, columns: ColumnInfo[]) =>
  column.pk === 1 &&
  column.type.toUpperCase() === "INTEGER" &&
  columns.every((other) => other === column || other.pk === 0);

/** Adds rows to every table, with every column filled. */
function seed(db: Db, serialStart = 1): number {
  let serial = serialStart;
  const tables = tableNames(db);
  for (const table of parentsFirst(db, tables)) {
    const all = columnsOf(db, table);
    const columns = all.filter((c) => !isRowId(c, all));
    const keys = foreignKeysOf(db, table);
    for (let row = 0; row < ROWS_PER_TABLE; row++) {
      serial += 1;
      const values = columns.map((column) => {
        const key = keys.find((k) => k.from === column.name);
        if (!key || !tables.includes(key.table)) {
          return syntheticValue(column, serial);
        }
        const target = key.to ? quote(key.to) : "rowid";
        const parent = db
          .prepare(
            `SELECT ${target} AS value FROM ${quote(key.table)} ORDER BY rowid LIMIT 1 OFFSET ?`
          )
          .get(row) as { value: unknown } | undefined;
        return parent?.value ?? null;
      });
      const names = columns.map((c) => quote(c.name)).join(", ");
      const marks = columns.map(() => "?").join(", ");
      const sql =
        columns.length === 0
          ? `INSERT INTO ${quote(table)} DEFAULT VALUES`
          : `INSERT INTO ${quote(table)} (${names}) VALUES (${marks})`;
      try {
        db.prepare(sql).run(...values);
      } catch (error) {
        throw new Error(
          `The migration guard could not seed a row into ${table}: ${(error as Error).message}. ` +
            "Teach syntheticValue() in scripts/migration-guard/data-loss.ts this column."
        );
      }
    }
  }
  return serial;
}

function measure(db: Db): DbState {
  const state: DbState = new Map();
  for (const table of tableNames(db)) {
    const values = new Map<string, number>();
    for (const column of columnsOf(db, table)) {
      const { n } = db
        .prepare(
          `SELECT COUNT(${quote(column.name)}) AS n FROM ${quote(table)}`
        )
        .get() as { n: number };
      values.set(column.name, n);
    }
    const { n } = db
      .prepare(`SELECT COUNT(*) AS n FROM ${quote(table)}`)
      .get() as { n: number };
    state.set(table, { rows: n, values });
  }
  return state;
}

const identifier = String.raw`[\`"\[]?(\w+)[\`"\]]?`;
const tableRename = new RegExp(
  String.raw`ALTER\s+TABLE\s+${identifier}\s+RENAME\s+TO\s+${identifier}`,
  "gi"
);
const columnRename = new RegExp(
  String.raw`ALTER\s+TABLE\s+${identifier}\s+RENAME\s+COLUMN\s+${identifier}\s+TO\s+${identifier}`,
  "gi"
);
const deleteFrom = new RegExp(
  String.raw`^\s*DELETE\s+FROM\s+${identifier}`,
  "i"
);

/** Where each table and column went: a rename moves data, it loses none. */
function renames(sql: string) {
  const tables = new Map<string, string>();
  const columns = new Map<string, string>();
  for (const [, from, to] of sql.matchAll(tableRename)) tables.set(from, to);
  for (const [, table, from, to] of sql.matchAll(columnRename)) {
    columns.set(`${table}.${from}`, to);
  }
  return { tables, columns };
}

function compare(
  migration: Migration,
  before: DbState,
  after: DbState
): Loss[] {
  const losses: Loss[] = [];
  const moved = renames(migration.sql);
  const lose = (kind: Loss["kind"], subject: string, detail: string) =>
    losses.push({ migration: migration.tag, kind, subject, detail });
  for (const [table, old] of before) {
    const newTable = moved.tables.get(table) ?? table;
    const now = after.get(newTable);
    if (!now) {
      lose("table", table, `table ${table} is gone`);
      continue;
    }
    if (now.rows < old.rows) {
      lose("rows", table, `${table} went from ${old.rows} rows to ${now.rows}`);
    }
    for (const [column, count] of old.values) {
      const newColumn =
        moved.columns.get(`${table}.${column}`) ??
        moved.columns.get(`${newTable}.${column}`) ??
        column;
      const nowCount = now.values.get(newColumn);
      if (nowCount === undefined) {
        lose(
          "column",
          `${table}.${column}`,
          `column ${table}.${column} is gone`
        );
      } else if (nowCount < count && now.rows >= old.rows) {
        lose(
          "values",
          `${table}.${column}`,
          `${table}.${column} held ${count} values and now holds ${nowCount}`
        );
      }
    }
  }
  // Seeded rows may not match a DELETE's condition: name every DELETE.
  for (const statement of statements(migration.sql)) {
    const table = deleteFrom.exec(statement)?.[1];
    if (table && !losses.some((l) => l.subject === table)) {
      lose("rows", table, `deletes rows from ${table}: ${statement}`);
    }
  }
  return losses;
}

/**
 * Applies `existing` to an empty database, then seeds it and applies each
 * of `added` in turn, seeding again before each one. Returns what each added
 * migration lost.
 */
export function findDataLoss(
  existing: Migration[],
  added: Migration[]
): Loss[] {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  try {
    for (const migration of existing) apply(db, migration);
    const losses: Loss[] = [];
    let serial = 0;
    for (const migration of added) {
      serial = seed(db, serial);
      const before = measure(db);
      apply(db, migration);
      losses.push(...compare(migration, before, measure(db)));
    }
    return losses;
  } finally {
    db.close();
  }
}
