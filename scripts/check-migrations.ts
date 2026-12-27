// The migration guard (`npm run check:migrations`, part of `npm run check`):
// 1. The snapshot in drizzle/meta/ matches app/db/schema.ts.
// 2. No migration the base branch already has was edited or removed.
// 3. Every migration this branch adds is applied to a seeded database, and no
//    table, column, row or value disappears unless the pull request body
//    declares it under "## Data loss" (see migration-guard/declaration.ts).
import { join } from "node:path";
import { findDataLoss } from "./migration-guard/data-loss";
import { undeclared } from "./migration-guard/declaration";
import { snapshotDrift } from "./migration-guard/drift";
import {
  baseCommit,
  pullRequestBody,
  readMigrations,
  readMigrationsAt,
} from "./migration-guard/sources";

const repoRoot = join(import.meta.dirname, "..");
const FOLDER = "drizzle";
const problems: string[] = [];

const drift = snapshotDrift({
  repoRoot,
  schemaPath: join(repoRoot, "app/db/schema.ts"),
  migrationsFolder: join(repoRoot, FOLDER),
});
if (drift.drifted) {
  problems.push(
    "The migration snapshot does not match app/db/schema.ts. Run `npm run db:generate` " +
      `and commit what it writes (database-migrations skill). drizzle-kit said:\n${drift.output}`
  );
}

const base = baseCommit(process.env);
const merged = readMigrationsAt(base, FOLDER);
const current = readMigrations(join(repoRoot, FOLDER));
for (const old of merged) {
  const now = current.find((m) => m.tag === old.tag);
  if (now?.sql !== old.sql) {
    problems.push(
      `Migration ${old.tag} is on the base branch and was ${now ? "edited" : "removed"}. ` +
        "Never edit a merged migration: add a new one."
    );
  }
}

const mergedTags = new Set(merged.map((m) => m.tag));
const existing = current.filter((m) => mergedTags.has(m.tag));
const added = current.filter((m) => !mergedTags.has(m.tag));
const losses = undeclared(
  findDataLoss(existing, added),
  pullRequestBody(process.env)
);
for (const loss of losses) {
  problems.push(
    `Migration ${loss.migration} loses data: ${loss.detail}. If that is intended, ` +
      `declare it in the pull request body under "## Data loss" as "- \`${loss.subject}\`: why".`
  );
}

if (problems.length > 0) {
  console.error("The migration guard failed:\n");
  for (const problem of problems) console.error(`  - ${problem}\n`);
  process.exit(1);
}
process.stdout.write(
  `Migration guard: snapshot matches the schema; ${added.length} new migration(s) lose no undeclared data.\n`
);
