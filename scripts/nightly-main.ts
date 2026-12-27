/**
 * The nightly check of `main`. `docs/agents/nightly-main.yml` runs it.
 *
 *     npx tsx scripts/nightly-main.ts [--good <sha>]
 *
 * It verifies HEAD (see `verificationSteps`). If HEAD fails, it searches the
 * first-parent commits after `--good`, the last commit a nightly run passed
 * on, for the first that fails, each in a fresh worktree. Without `--good`
 * it searches the last `FALLBACK_RANGE` merges.
 *
 * It writes `status=green` or `status=red` and `first_failing=<sha>` to
 * `$GITHUB_OUTPUT` when that is set, and exits 1 when HEAD fails. It opens
 * nothing and holds no token: the workflow's next job opens the revert pull
 * request and pauses the chain.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  findFirstFailingMerge,
  verificationSteps,
} from "./nightly-main/first-failing-merge";

/** How far back to search when no nightly run has passed yet. */
const FALLBACK_RANGE = 20;

function git(args: string[], cwd?: string): string[] {
  return execFileSync("git", args, { cwd, encoding: "utf8" })
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Run every verification step in `cwd`; false at the first that fails. */
function verify(cwd: string, base: string, label: string): boolean {
  for (const step of verificationSteps(base)) {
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
    return verify(dir, base, sha.slice(0, 7));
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

const { values } = parseArgs({ options: { good: { type: "string" } } });
const merges = values.good
  ? git(["rev-list", "--first-parent", "--reverse", `${values.good}..HEAD`])
  : git([
      "rev-list",
      "--first-parent",
      `--max-count=${FALLBACK_RANGE}`,
      "HEAD",
    ]).reverse();

if (merges.length === 0) {
  console.log(`Nothing merged since ${values.good}.`);
  output({ status: "green" });
  process.exit(0);
}

// The commit before the oldest merge searched, taken to pass.
const base = values.good ?? git(["rev-parse", `${merges[0]}^`])[0];

if (verify(process.cwd(), base, "HEAD")) {
  output({ status: "green" });
  process.exit(0);
}

const firstFailing = await findFirstFailingMerge(merges, async (sha) =>
  verifyCommit(sha, base)
);
console.log(`\nFirst failing merge: ${firstFailing}`);
output({ status: "red", first_failing: firstFailing });
process.exit(1);
