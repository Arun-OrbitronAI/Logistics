// Fails when a pull request's body is not ready to merge:
// - GitHub would close a spec (an issue with sub-issues) on merge. GitHub
//   reads "close #3" even inside "does not close #3", so this asks GitHub
//   which issues it will close rather than reading the words.
// - A placeholder is still there: "<to be added>" (the agent run cost: a
//   person reads it from /usage, and a factory run writes it from the run) or
//   "<!-- screenshot: … -->" (a screenshot nobody attached: `gh pr edit
//   --attach` uploads it and puts it in the body).
// Usage: node scripts/check-pr-body.js <pr-number>
//        node scripts/check-pr-body.js --json <file>   ({ body, closing: [{ number, subIssues }] })
// CI runs it from .github/workflows/pr-body.yml on every edit of the body.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PLACEHOLDERS = [/to be added/i, /<!--\s*screenshot:/i];

function fetchPullRequest(number) {
  const query = `query($owner: String!, $name: String!, $number: Int!) {
    repository(owner: $owner, name: $name) {
      pullRequest(number: $number) {
        body
        closingIssuesReferences(first: 50) {
          nodes { number subIssues { totalCount } }
        }
      }
    }
  }`;
  const [owner, name] = execFileSync(
    "gh",
    ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"],
    { encoding: "utf8" }
  )
    .trim()
    .split("/");
  const result = JSON.parse(
    execFileSync(
      "gh",
      [
        "api",
        "graphql",
        "-f",
        `query=${query}`,
        "-F",
        `owner=${owner}`,
        "-F",
        `name=${name}`,
        "-F",
        `number=${number}`,
      ],
      { encoding: "utf8" }
    )
  );
  const pr = result.data.repository.pullRequest;
  return {
    body: pr.body,
    closing: pr.closingIssuesReferences.nodes.map((issue) => ({
      number: issue.number,
      subIssues: issue.subIssues.totalCount,
    })),
  };
}

const [first, second] = process.argv.slice(2);
if (!first) {
  console.error("Usage: node scripts/check-pr-body.js <pr-number>");
  process.exit(2);
}
const pr =
  first === "--json"
    ? JSON.parse(readFileSync(second, "utf8"))
    : fetchPullRequest(first);

const problems = [];
for (const issue of pr.closing) {
  if (issue.subIssues > 0) {
    problems.push(
      `Merging closes #${issue.number}, a spec with ${issue.subIssues} sub-issues. ` +
        `Link it as "Part of spec #${issue.number}", with no close, fix or resolve word before it.`
    );
  }
}
// A placeholder quoted in code (a fenced block or `inline`) is an example, not
// a gap: only prose is checked.
let inFence = false;
pr.body.split("\n").forEach((line, index) => {
  if (/^\s*(```|~~~)/.test(line)) {
    inFence = !inFence;
    return;
  }
  const prose = line.replace(/`[^`]*`/g, "");
  if (!inFence && PLACEHOLDERS.some((pattern) => pattern.test(prose))) {
    problems.push(
      `Line ${index + 1} still holds a placeholder: ${line.trim()}`
    );
  }
});

if (problems.length > 0) {
  console.error("The PR body is not ready to merge:\n");
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error(
    "\nFill in the cost from /usage, and attach each screenshot with `gh pr edit <number> --attach <file>`."
  );
  process.exit(1);
}
console.log("PR body: no spec closed, no placeholder left.");
