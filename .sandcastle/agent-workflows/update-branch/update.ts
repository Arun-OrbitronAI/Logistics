import * as path from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { noSandbox } from "@ai-hero/sandcastle/sandboxes/no-sandbox";
import { claudeAgent, required } from "../shared/common";
import { meterCost } from "../shared/cost";

// The workflow has started `git merge origin/main` and stopped on conflicts.
// The agent resolves them and commits the merge. It holds no GitHub token:
// the workflow checks its work and pushes it.
const meter = meterCost("update-branch");
await sandcastle
  .run({
    name: "update-branch",
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: meter.logging,
    promptFile: path.join(import.meta.dirname, "prompt.md"),
    promptArgs: {
      PR_NUMBER: required("PR_NUMBER"),
      BRANCH: required("BRANCH"),
    },
  })
  .finally(meter.writeCost);
