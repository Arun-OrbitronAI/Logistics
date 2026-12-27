import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { snapshotDrift } from "./drift";

const repoRoot = join(import.meta.dirname, "../..");
const schemaPath = join(repoRoot, "app/db/schema.ts");
const migrationsFolder = join(repoRoot, "drizzle");

// Planted files live under node_modules/.cache so the schema still resolves
// drizzle-orm.
const planted: string[] = [];
function plantDir() {
  const cache = join(repoRoot, "node_modules", ".cache");
  mkdirSync(cache, { recursive: true });
  const dir = mkdtempSync(join(cache, "drift-test-"));
  planted.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of planted.splice(0)) rmSync(dir, { recursive: true });
});

describe("snapshotDrift", () => {
  it("passes the schema and migrations as committed", () => {
    expect(
      snapshotDrift({ repoRoot, schemaPath, migrationsFolder }).drifted
    ).toBe(false);
  });

  it("catches a schema edited without npm run db:generate", () => {
    const schema = join(plantDir(), "schema.ts");
    writeFileSync(
      schema,
      readFileSync(schemaPath, "utf8").replace(
        '  name: text("name").notNull(),',
        '  name: text("name").notNull(),\n  nickname: text("nickname"),'
      )
    );
    const drift = snapshotDrift({
      repoRoot,
      schemaPath: schema,
      migrationsFolder,
    });
    expect(drift.drifted).toBe(true);
    expect(drift.output).toContain("nickname");
  });

  it("catches a snapshot edited by hand", () => {
    const folder = join(plantDir(), "drizzle");
    cpSync(migrationsFolder, folder, { recursive: true });
    const journal = JSON.parse(
      readFileSync(join(folder, "meta/_journal.json"), "utf8")
    );
    const last = journal.entries.length - 1;
    const snapshotFile = join(
      folder,
      `meta/${String(last).padStart(4, "0")}_snapshot.json`
    );
    writeFileSync(
      snapshotFile,
      readFileSync(snapshotFile, "utf8").replace('"title"', '"heading"')
    );
    expect(
      snapshotDrift({ repoRoot, schemaPath, migrationsFolder: folder }).drifted
    ).toBe(true);
  });
});
