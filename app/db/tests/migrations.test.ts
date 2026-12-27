import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const drizzleFolder = path.resolve(import.meta.dirname, "../../../drizzle");

function applyMigration(sqlite: Database.Database, file: string) {
  const text = readFileSync(path.join(drizzleFolder, file), "utf8");
  for (const statement of text.split("--> statement-breakpoint"))
    sqlite.exec(statement);
}

describe("0001_rename_user_role_to_access_level", () => {
  it("keeps each User's Admin or Member value as their access level", () => {
    const sqlite = new Database(":memory:");
    applyMigration(sqlite, "0000_rainy_tag.sql");
    sqlite
      .prepare(
        "INSERT INTO users (name, email, role) VALUES (?, ?, ?), (?, ?, ?)"
      )
      .run(
        "Ada Admin",
        "ada@example.com",
        "admin",
        "Mo Member",
        "mo@example.com",
        "member"
      );

    applyMigration(sqlite, "0001_rename_user_role_to_access_level.sql");

    expect(
      sqlite.prepare("SELECT name, access_level FROM users ORDER BY id").all()
    ).toEqual([
      { name: "Ada Admin", access_level: "admin" },
      { name: "Mo Member", access_level: "member" },
    ]);
  });
});
