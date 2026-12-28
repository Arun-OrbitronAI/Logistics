// Rebuilds the disposable development database: drops every table, replays
// the migrations in drizzle/, and inserts the starting data. The database
// holds nothing but this seed, so it is safe to run at any time.
// Run: npm run db:seed   (see the database-migrations skill)
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "../app/db/schema";
import {
  type PlacementSize,
  SCHEMA_VERSION,
} from "@arun-orbitronai/analytics-dashboard";
import {
  STAT_CARD_DEFAULT_SIZE,
  DONUT_CHART_DEFAULT_SIZE,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { HostWidgetId, TASK_BOARD_SIZE } from "../app/modules/dashboards/index";
import {
  createDashboardStore,
  createRoleStore,
} from "../app/modules/dashboards/index.server";
import { createTaskStore } from "../app/modules/tasks/index.server";

const file = process.env.DATABASE_PATH ?? "data.db";
const sqlite = new Database(file);
sqlite.pragma("foreign_keys = OFF");
// Children before parents. Add every new table here (database-migrations skill).
for (const table of [
  "user_roles",
  "dashboards",
  "tasks",
  "users",
  "__drizzle_migrations",
]) {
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
const sam = insertUser(
  "Sam Member",
  "sam@example.com",
  schema.UserAccessLevel.Member
);
const fay = insertUser(
  "Fay Member",
  "fay@example.com",
  schema.UserAccessLevel.Member
);

// Roles: Ada, the Admin, has none; Mo has Operations, Sam both, Fay Finance.
const roles = createRoleStore(db);
roles.grant(mo.id, schema.UserRole.Operations);
roles.grant(sam.id, schema.UserRole.Operations);
roles.grant(sam.id, schema.UserRole.Finance);
roles.grant(fay.id, schema.UserRole.Finance);

// Tasks opened and done across the last five weeks, so the charts, which
// count the last weeks up to now, have something to draw. Arrange data
// through the module, as tests do, so seed rows obey its rules.
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
let tick = now;
const store = createTaskStore(db, { now: () => new Date(tick) });
/** Moves the seed's clock to `days` days ago. */
const daysAgo = (days: number) => {
  tick = now - days * DAY;
};
const open = (owner: schema.User, days: number, title: string) => {
  daysAgo(days);
  return store.create(owner.id, title);
};
/** A task opened `days` ago and done two days later. */
const done = (owner: schema.User, days: number, title: string) => {
  const task = open(owner, days, title);
  daysAgo(days - 2);
  store.complete(owner, task.id);
};
done(ada, 34, "Set up the factory secrets");
done(sam, 30, "Count the pallets in bay 4");
done(mo, 26, "Book the Tuesday collection");
open(mo, 24, "Read the coding standards");
done(fay, 20, "Reconcile the fuel invoices");
done(sam, 17, "Renew the forklift lease");
open(sam, 13, "Chase the missing delivery note");
done(mo, 10, "Reroute the Leeds van");
open(mo, 8, "Write the first spec");
open(fay, 6, "Approve the carrier rates");
done(sam, 5, "Send the weekly manifest");
open(sam, 3, "Plan the depot stocktake");
open(mo, 1, "Run npm run check");

// Mo saved a Dashboard of their own: a Tab that holds a Placement of Tasks by
// status, a Finance Widget Mo's Operations Role does not permit. It stays in
// the document, hidden, and shows if Mo is given Finance. Ada, Sam and Fay
// have saved nothing: their Dashboards start from their Roles' Templates.
const dashboards = createDashboardStore(db, { now: () => new Date(now) });
const placement = (widgetId: HostWidgetId, size: PlacementSize) => ({
  id: `my-week-${widgetId}`,
  widgetId,
  size,
});
dashboards.save(
  mo.id,
  {
    schemaVersion: SCHEMA_VERSION,
    activeTabId: "my-week",
    tabs: [
      {
        id: "my-week",
        name: "My week",
        templateId: null,
        edited: false,
        placements: [
          placement(HostWidgetId.OpenTasks, STAT_CARD_DEFAULT_SIZE),
          placement(HostWidgetId.TasksByStatus, DONUT_CHART_DEFAULT_SIZE),
          placement(HostWidgetId.TaskBoard, TASK_BOARD_SIZE),
        ],
      },
    ],
  },
  null
);

const counts = Object.fromEntries(
  ["users", "user_roles", "tasks", "dashboards"].map((t) => [
    t,
    (sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n,
  ])
);
console.log(`Seeded ${file}:`, counts);
sqlite.close();
