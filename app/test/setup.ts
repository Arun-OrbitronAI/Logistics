import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as schema from "~/db/schema";

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../drizzle"
);

/**
 * A fresh in-memory SQLite database with every table, for one test.
 * It replays the same Drizzle migrations as the real database, so test and
 * production schemas cannot drift apart.
 */
export function createTestDb() {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  const testDb = drizzle(sqlite, { schema });
  migrate(testDb, { migrationsFolder });
  return testDb;
}

export type TestDb = ReturnType<typeof createTestDb>;

/** Adds one User at `accessLevel`. */
export function insertUser(
  testDb: TestDb,
  user: { name: string; email: string; accessLevel: schema.UserAccessLevel }
) {
  return testDb.insert(schema.users).values(user).returning().get();
}

/** The base rows most tests need: one admin and two members. */
export function seedBaseData(testDb: TestDb) {
  const admin = insertUser(testDb, {
    name: "Ada Admin",
    email: "admin@example.com",
    accessLevel: schema.UserAccessLevel.Admin,
  });
  const member = insertUser(testDb, {
    name: "Mo Member",
    email: "member@example.com",
    accessLevel: schema.UserAccessLevel.Member,
  });
  const other = insertUser(testDb, {
    name: "Olu Other",
    email: "other@example.com",
    accessLevel: schema.UserAccessLevel.Member,
  });
  return { admin, member, other };
}

/** A clock the test controls (CODING_STANDARDS: "Inject the clock"). */
export function fixedClock(iso = "2026-01-15T10:00:00Z") {
  let now = new Date(iso);
  return {
    now: () => now,
    advance(ms: number) {
      now = new Date(now.getTime() + ms);
    },
  };
}
