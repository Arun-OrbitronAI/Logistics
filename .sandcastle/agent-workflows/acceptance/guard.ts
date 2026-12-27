import { execFileSync } from "node:child_process";
import { checkAcceptance } from "./history";

// `npm run lint:acceptance`, part of `npm run check`, so CI runs it on every
// pull request. Fails when a commit after the acceptance step changes a
// ticket's acceptance tests, or a test no longer matches its manifest.

const branch = process.env.GITHUB_BASE_REF || "main";
const base = `origin/${branch}`;

// CI checks out one commit. Fetch the base with its history, so the
// branch's commits can be told apart from main's. Without it only the
// hashes can be checked, and a commit that deletes a test with its manifest
// passes: that is enough on a laptop, but CI fails rather than pass blind.
const shallow =
  execFileSync("git", ["rev-parse", "--is-shallow-repository"], {
    encoding: "utf8",
  }).trim() === "true";
if (shallow) {
  try {
    execFileSync(
      "git",
      [
        "fetch",
        "--quiet",
        "--no-tags",
        "--unshallow",
        "origin",
        `+refs/heads/${branch}:refs/remotes/origin/${branch}`,
      ],
      { stdio: "inherit" }
    );
  } catch {
    console.error(`Could not fetch ${base}'s history.`);
  }
}

const { problems, historyChecked } = checkAcceptance({
  cwd: process.cwd(),
  base,
});

if (!historyChecked) {
  console.error(
    `No ${base} to compare with: checked the acceptance tests' hashes only.`
  );
  if (process.env.CI) process.exit(1);
}
if (problems.length > 0) {
  console.error("The acceptance tests changed after the acceptance step:\n");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(`
A ticket's acceptance tests are fixed before it is built (ADR 0015). Make
the implementation pass them, and undo the change to the tests. If a test is
wrong, say so in the pull request: a person rewrites it, in a commit with an
"Acceptance-Tests: #<ticket>" trailer at the start of the branch.`);
  process.exit(1);
}
