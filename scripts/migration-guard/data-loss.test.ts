import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findDataLoss, type Migration } from "./data-loss";
import { undeclared } from "./declaration";
import { readMigrations } from "./sources";

// Each test plants a migration on top of the real ones in drizzle/ and checks
// what the guard says about it.
const real = readMigrations(join(import.meta.dirname, "../../drizzle"));
const planted = (sql: string): Migration => ({ tag: "9999_planted", sql });
const lossesOf = (sql: string) =>
  findDataLoss(real, [planted(sql)]).map(({ kind, subject }) => ({
    kind,
    subject,
  }));

// Drizzle's way to change a column SQLite cannot ALTER: copy into a new table.
const recreateTasks = (columns: string, copied: string) =>
  [
    `CREATE TABLE \`__new_tasks\` (${columns})`,
    `INSERT INTO \`__new_tasks\`(${copied}) SELECT ${copied} FROM \`tasks\``,
    "DROP TABLE `tasks`",
    "ALTER TABLE `__new_tasks` RENAME TO `tasks`",
  ].join(";\n--> statement-breakpoint\n");

describe("findDataLoss", () => {
  it("passes every real migration, each on a database seeded before it", () => {
    for (let i = 0; i < real.length; i++) {
      expect(findDataLoss(real.slice(0, i), [real[i]])).toEqual([]);
    }
  });

  it("passes a migration that only adds", () => {
    expect(lossesOf("ALTER TABLE `tasks` ADD `note` text")).toEqual([]);
    expect(
      lossesOf("CREATE TABLE `roles` (`id` integer PRIMARY KEY, `name` text)")
    ).toEqual([]);
  });

  it("passes a renamed table or column: the data moved", () => {
    expect(
      lossesOf('ALTER TABLE `tasks` RENAME COLUMN "title" TO "name"')
    ).toEqual([]);
    expect(lossesOf("ALTER TABLE `tasks` RENAME TO `jobs`")).toEqual([]);
  });

  it("catches a dropped column", () => {
    expect(lossesOf("ALTER TABLE `tasks` DROP COLUMN `title`")).toEqual([
      { kind: "column", subject: "tasks.title" },
    ]);
  });

  it("catches a dropped table", () => {
    expect(lossesOf("DROP TABLE `tasks`")).toEqual([
      { kind: "table", subject: "tasks" },
    ]);
  });

  it("catches deleted rows", () => {
    expect(lossesOf("DELETE FROM `tasks`")).toEqual([
      { kind: "rows", subject: "tasks" },
    ]);
  });

  it("seeds a table keyed by two columns, an INTEGER one first", () => {
    expect(lossesOf("DELETE FROM `user_roles`")).toEqual([
      { kind: "rows", subject: "user_roles" },
    ]);
  });

  it("catches a DELETE whose condition no seeded row matches", () => {
    expect(lossesOf("DELETE FROM `tasks` WHERE `status` = 'done'")).toEqual([
      { kind: "rows", subject: "tasks" },
    ]);
  });

  it("catches a table rebuilt without one of its columns", () => {
    const columns =
      "`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `owner_id` integer NOT NULL REFERENCES `users`(`id`), `title` text NOT NULL, `status` text DEFAULT 'open' NOT NULL, `created_at` integer NOT NULL, `deleted_at` integer";
    expect(
      lossesOf(
        recreateTasks(
          columns,
          "`id`, `owner_id`, `title`, `status`, `created_at`, `deleted_at`"
        )
      )
    ).toEqual([{ kind: "column", subject: "tasks.completed_at" }]);
  });

  it("catches a column whose values were wiped", () => {
    expect(lossesOf("UPDATE `tasks` SET `completed_at` = NULL")).toEqual([
      { kind: "values", subject: "tasks.completed_at" },
    ]);
  });

  it("names a migration that fails on a seeded database", () => {
    expect(() => lossesOf("DROP TABLE `users`")).toThrow(
      /9999_planted fails on a seeded database: FOREIGN KEY constraint failed/
    );
  });

  it("checks each added migration on the rows the one before left", () => {
    const losses = findDataLoss(real, [
      planted("ALTER TABLE `tasks` ADD `note` text"),
      { tag: "9999_second", sql: "ALTER TABLE `tasks` DROP COLUMN `note`" },
    ]);
    expect(losses).toEqual([
      expect.objectContaining({
        migration: "9999_second",
        subject: "tasks.note",
      }),
    ]);
  });
});

describe("undeclared", () => {
  const losses = findDataLoss(real, [
    planted(
      "ALTER TABLE `tasks` DROP COLUMN `title`;\n--> statement-breakpoint\nDELETE FROM `users` WHERE 0"
    ),
  ]);

  it("fails every loss when the body declares nothing", () => {
    expect(undeclared(losses, "## What\n\nA change.")).toHaveLength(2);
  });

  it("lets through only the losses the body declares", () => {
    const body = [
      "## Data loss",
      "",
      "- `tasks.title`: replaced by name, copied first",
      "",
      "## Evidence",
      "- users",
    ].join("\n");
    expect(undeclared(losses, body).map((l) => l.subject)).toEqual(["users"]);
  });

  it("accepts both declared, bare or in backticks, in any case", () => {
    const body = "### Data Loss\n\n* TASKS.title\n- `users`: test rows only";
    expect(undeclared(losses, body)).toEqual([]);
  });
});
