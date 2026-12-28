import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

// Enumerations live here, next to the columns that store them
// (CODING_STANDARDS: "Enumerations live in the schema file").

export const UserAccessLevel = {
  Admin: "admin",
  Member: "member",
} as const;
export type UserAccessLevel =
  (typeof UserAccessLevel)[keyof typeof UserAccessLevel];

/**
 * The reference host's Roles (GLOSSARY.md): which Widgets a User may see and
 * which Templates they start from. Not the access level.
 */
export const UserRole = {
  Operations: "operations",
  Finance: "finance",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const TaskStatus = {
  Open: "open",
  Done: "done",
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  accessLevel: text("access_level", {
    enum: [UserAccessLevel.Admin, UserAccessLevel.Member],
  })
    .notNull()
    .default(UserAccessLevel.Member),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const tasks = sqliteTable(
  "tasks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ownerId: integer("owner_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    status: text("status", { enum: [TaskStatus.Open, TaskStatus.Done] })
      .notNull()
      .default(TaskStatus.Open),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    // Soft delete: a person can point at a task (a link, a mention), so it is
    // hidden, never removed (CODING_STANDARDS: "Soft-delete anything a person
    // can point at").
    deletedAt: integer("deleted_at", { mode: "timestamp" }),
  },
  (table) => [index("tasks_owner_idx").on(table.ownerId, table.deletedAt)]
);

// One row per User who has saved their Dashboard: the Dashboard document as
// JSON and its Revision, a count each save adds one to (ADR 0008). A User who
// never edited their Dashboard has no row (ADR 0009).
export const dashboards = sqliteTable("dashboards", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id),
  document: text("document", { mode: "json" }).notNull(),
  revision: integer("revision").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// Each Role a User has, one row per User and Role. A User may have any number
// of Roles, none included.
export const userRoles = sqliteTable(
  "user_roles",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    role: text("role", {
      enum: [UserRole.Operations, UserRole.Finance],
    }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.role] })]
);

export type User = typeof users.$inferSelect;
export type Task = typeof tasks.$inferSelect;
