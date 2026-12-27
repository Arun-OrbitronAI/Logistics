// Rebuilds the disposable development database: drops every table, replays
// the migrations in drizzle/, and inserts the starting data. The database
// holds nothing but this seed, so it is safe to run at any time.
// Run: npm run db:seed   (see the database-migrations skill)
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "../app/db/schema";
import { overviewDocument } from "../app/modules/dashboards/index";
import { createDashboardStore } from "../app/modules/dashboards/index.server";
import { createTaskStore } from "../app/modules/tasks/index.server";

const file = process.env.DATABASE_PATH ?? "data.db";
const sqlite = new Database(file);
sqlite.pragma("foreign_keys = OFF");
// Children before parents. Add every new table here (database-migrations skill).
for (const table of ["dashboards", "tasks", "users", "__drizzle_migrations"]) {
  sqlite.exec(`DROP TABLE IF EXISTS ${table}`);
}
sqlite.pragma("foreign_keys = ON");

const db = drizzle(sqlite, { schema });
migrate(db, { migrationsFolder: "drizzle" });

const insertUser = (
  name: string,
  email: string,
  accessLevel: schema.UserAccessLevel
) =>
  db
    .insert(schema.users)
    .values({ name, email, accessLevel })
    .returning()
    .get();
const ada = insertUser(
  "Ada Admin",
  "ada@example.com",
  schema.UserAccessLevel.Admin
);
const mo = insertUser(
  "Mo Member",
  "mo@example.com",
  schema.UserAccessLevel.Member
);

// Arrange data through the module, as tests do, so seed rows obey its rules.
let tick = Date.parse("2026-01-01T09:00:00Z");
const store = createTaskStore(db, { now: () => new Date((tick += 60_000)) });
for (const title of [
  "Read the coding standards",
  "Write the first spec",
  "Run npm run check",
]) {
  store.create(mo.id, title);
}
const done = store.create(ada.id, "Set up the factory secrets");
store.complete(ada, done.id);

// Each seeded User starts with a saved Dashboard: one Overview Tab of the
// host's Widgets.
const dashboards = createDashboardStore(db, { now: () => new Date(tick) });
for (const user of [ada, mo]) {
  dashboards.save(user.id, overviewDocument(), null);
}

const counts = Object.fromEntries(
  ["users", "tasks", "dashboards"].map((t) => [
    t,
    (sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n,
  ])
);
console.log(`Seeded ${file}:`, counts);
sqlite.close();
