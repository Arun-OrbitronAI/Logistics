// UserPromptSubmit hook (.claude/settings.json). Blocks a prompt that starts
// with /<name> when <name> is one of this repo's skills but is not on the
// branch checked out: its PR is not merged yet. Without the skill, the agent
// improvises the workflow instead of following it. A pasted prompt reaches the
// agent even when Claude Code does not know the command, so this checks.
//
// Every other prompt passes: plain text, Claude Code's own commands (/usage,
// /model…), plugin skills (/grilling:grilling) and any name the repo's git
// history has never held as a skill. If git fails, the prompt passes too.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function git(cwd, args) {
  return execFileSync("git", ["-C", cwd, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  // A paste can wrap the prompt in <pasted_content …> tags.
  const text = String(input.prompt ?? "")
    .replace(/^(\s|<\/?pasted_content[^>]*>)+/, "")
    .trimStart();
  const name = /^\/([A-Za-z0-9_-]+)(?=\s|$)/.exec(text)?.[1];
  if (!name) process.exit(0);

  const root = git(input.cwd ?? process.cwd(), [
    "rev-parse",
    "--show-toplevel",
  ]);
  const skill = `.agents/skills/${name}/SKILL.md`;
  if (existsSync(join(root, skill))) process.exit(0);

  const elsewhere = git(root, [
    "log",
    "--all",
    "-1",
    "--format=%h %s",
    "--",
    skill,
  ]);
  if (!elsewhere) process.exit(0);

  const branch = git(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
  console.error(
    `/${name} is a skill of this repo, but it is not on this branch (${branch}).\n` +
      `It was last changed in ${elsewhere}.\n` +
      "Merge the PR that adds it, check out a branch that has it, then run it again."
  );
  process.exit(2);
} catch {
  process.exit(0);
}
