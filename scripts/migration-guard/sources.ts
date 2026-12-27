// Where the migration guard's inputs come from: the migrations on disk, the
// migrations on the pull request's base branch, and the pull request body.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Migration } from "./data-loss";

const journalSchema = z.object({
  entries: z.array(z.object({ idx: z.number(), tag: z.string() })),
});

const JOURNAL = "meta/_journal.json";

function inJournalOrder(
  journal: string,
  read: (file: string) => string
): Migration[] {
  return journalSchema
    .parse(JSON.parse(journal))
    .entries.sort((a, b) => a.idx - b.idx)
    .map(({ tag }) => ({ tag, sql: read(`${tag}.sql`) }));
}

/** Every migration in a folder, in the order the migrator applies them. */
export function readMigrations(folder: string): Migration[] {
  return inJournalOrder(readFileSync(join(folder, JOURNAL), "utf8"), (file) =>
    readFileSync(join(folder, file), "utf8")
  );
}

const git = (args: string[]) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

/**
 * The commit the pull request merges into. In GitHub Actions the checkout is
 * shallow, so the base branch (`GITHUB_BASE_REF`) is fetched first; locally
 * it is the merge base with `origin/main`. `MIGRATION_BASE` overrides both.
 */
export function baseCommit(env: NodeJS.ProcessEnv): string {
  if (env.MIGRATION_BASE) return env.MIGRATION_BASE;
  if (env.GITHUB_BASE_REF) {
    git(["fetch", "--no-tags", "--depth=1", "origin", env.GITHUB_BASE_REF]);
    return git(["rev-parse", "FETCH_HEAD"]).trim();
  }
  return git(["merge-base", "HEAD", "origin/main"]).trim();
}

/** The migrations at `commit`, or none when it has no journal yet. */
export function readMigrationsAt(commit: string, folder: string): Migration[] {
  const show = (file: string) => git(["show", `${commit}:${folder}/${file}`]);
  let journal: string;
  try {
    journal = show(JOURNAL);
  } catch {
    return [];
  }
  return inJournalOrder(journal, show);
}

/**
 * The pull request body: `PR_BODY` when set, else the body in the event that
 * started the GitHub Actions run, else empty (a local run declares nothing).
 */
export function pullRequestBody(env: NodeJS.ProcessEnv): string {
  if (env.PR_BODY !== undefined) return env.PR_BODY;
  const eventPath = env.GITHUB_EVENT_PATH;
  if (!eventPath || !existsSync(eventPath)) return "";
  const event = z
    .object({
      pull_request: z.object({ body: z.string().nullable() }).optional(),
    })
    .parse(JSON.parse(readFileSync(eventPath, "utf8")));
  return event.pull_request?.body ?? "";
}
