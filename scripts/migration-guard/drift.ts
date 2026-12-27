// Asks drizzle-kit to generate a migration from the schema into a copy of the
// migrations folder. When the snapshot in `drizzle/meta/` matches the schema,
// it has nothing to generate; anything else is drift: someone edited
// `app/db/schema.ts` without `npm run db:generate`, or edited a snapshot.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";

export type Drift = { drifted: boolean; output: string };

const NOTHING_TO_DO = "No schema changes, nothing to migrate";

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: "utf8" }).sort();

/**
 * A fresh directory under `repoRoot`'s `node_modules/.cache`, where a schema
 * file still resolves `drizzle-orm`.
 */
export function cacheDir(repoRoot: string, prefix: string): string {
  const cache = join(repoRoot, "node_modules", ".cache");
  mkdirSync(cache, { recursive: true });
  return mkdtempSync(join(cache, prefix));
}

/**
 * `repoRoot` is where drizzle-kit and drizzle-orm are installed. The copy is
 * made under its `node_modules/.cache`, so a schema file there still resolves
 * `drizzle-orm`.
 */
export function snapshotDrift(options: {
  repoRoot: string;
  schemaPath: string;
  migrationsFolder: string;
}): Drift {
  const work = cacheDir(options.repoRoot, "migration-drift-");
  try {
    cpSync(options.migrationsFolder, join(work, "out"), { recursive: true });
    const before = listFiles(join(work, "out"));
    writeFileSync(
      join(work, "drizzle.config.json"),
      JSON.stringify({
        dialect: "sqlite",
        schema: resolve(options.schemaPath),
        // drizzle-kit reads `out` relative to the working directory.
        out: "./out",
      })
    );
    const run = spawnSync(
      join(options.repoRoot, "node_modules", ".bin", "drizzle-kit"),
      ["generate", "--config", "drizzle.config.json"],
      {
        cwd: work,
        encoding: "utf8",
        // No terminal: a rename question fails fast instead of waiting.
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 60_000,
      }
    );
    // drizzle-kit exits 0 even when it fails, so read what it said.
    const output = `${run.stdout ?? ""}${run.stderr ?? ""}${run.error?.message ?? ""}`;
    const after = listFiles(join(work, "out"));
    const unchanged =
      output.includes(NOTHING_TO_DO) &&
      JSON.stringify(before) === JSON.stringify(after);
    // Show what the missing migration would say.
    const generated = after
      .filter((file) => file.endsWith(".sql") && !before.includes(file))
      .map(
        (file) => `\n${file}:\n${readFileSync(join(work, "out", file), "utf8")}`
      )
      .join("");
    return { drifted: !unchanged, output: output + generated };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
