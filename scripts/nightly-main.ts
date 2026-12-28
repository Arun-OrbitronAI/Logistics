/**
 * The nightly check of `main`. `.github/workflows/nightly-main.yml` runs it
 * twice, as two steps, so a search that runs out of time keeps the first's
 * answer:
 *
 *     npx tsx scripts/nightly-main.ts [--good <sha>]
 *     npx tsx scripts/nightly-main.ts --search [--good <sha>]
 *
 * The first verifies HEAD (see `verificationSteps`), writes `status=green` or
 * `status=red`, and exits 1 when HEAD fails. The second searches the
 * first-parent commits after `--good`, the last commit a nightly run passed
 * on, for the first that fails, each in a fresh worktree, and writes
 * `first_failing=<sha>`. Without `--good` both use the last `FALLBACK_RANGE`
 * merges (see `searchRange`). Each writes to `$GITHUB_OUTPUT` when that is
 * set.
 *
 * It opens nothing and holds no token: the workflow's next job opens the
 * revert pull request and pauses the chain.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Git } from "./diff-base";
import {
  findFirstFailingMerge,
  searchRange,
  type VerificationStep,
  verificationSteps,
} from "./nightly-main/first-failing-merge";

const git: Git = (args) =>
  execFileSync("git", args, { encoding: "utf8" })
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Run every step in `cwd`; false at the first that fails. */
function verify(
  cwd: string,
  steps: VerificationStep[],
  label: string
): boolean {
  for (const step of steps) {
    console.log(`\n::group::${label}: ${step.name}`);
    const { status } = spawnSync(step.command, step.args, {
      cwd,
      stdio: "inherit",
      env: { ...process.env, ...step.env },
    });
    console.log("::endgroup::");
    if (status !== 0) {
      console.log(`${label}: ${step.name} failed (exit ${status}).`);
      return false;
    }
  }
  return true;
}

/**
 * Verify a commit other than HEAD, in a worktree of its own. HEAD is the
 * checkout the workflow already installed; a worktree needs its own install.
 */
function verifyCommit(sha: string, base: string): boolean {
  const dir = mkdtempSync(join(tmpdir(), "nightly-main-"));
  git(["worktree", "add", "--detach", dir, sha]);
  try {
    const install = spawnSync("npm", ["ci"], { cwd: dir, stdio: "inherit" });
    if (install.status !== 0) return false;
    return verify(dir, verificationSteps(base, "search"), sha.slice(0, 7));
  } finally {
    git(["worktree", "remove", "--force", dir]);
    rmSync(dir, { recursive: true, force: true });
  }
}

function output(values: Record<string, string>) {
  const file = process.env.GITHUB_OUTPUT;
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  console.log(lines.join("\n"));
  if (file) appendFileSync(file, `${lines.join("\n")}\n`);
}

const { values } = parseArgs({
  options: { good: { type: "string" }, search: { type: "boolean" } },
});
const range = searchRange(git, values.good);

if (range === null) {
  console.log(`Nothing merged since ${values.good ?? "the root commit"}.`);
  output({ status: "green" });
  process.exit(0);
}

const { base, merges } = range;

if (values.search) {
  const firstFailing = await findFirstFailingMerge(merges, async (sha) =>
    verifyCommit(sha, base)
  );
  console.log(`\nFirst failing merge: ${firstFailing}`);
  output({ first_failing: firstFailing });
  process.exit(0);
}

if (verify(process.cwd(), verificationSteps(base, "head"), "HEAD")) {
  output({ status: "green" });
  process.exit(0);
}
output({ status: "red" });
process.exit(1);
