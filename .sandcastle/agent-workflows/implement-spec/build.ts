import * as path from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { noSandbox } from "@ai-hero/sandcastle/sandboxes/no-sandbox";
import { claudeAgent } from "../shared/common";
import { meterCost } from "../shared/cost";

// Like the one-off implementer: the agent edits and commits, through the
// pre-commit hook; the workflow pushes and opens the PR.
const meter = meterCost("build-ticket");
await sandcastle
  .run({
    name: "build-ticket",
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: meter.logging,
    promptFile: path.join(import.meta.dirname, "build-prompt.md"),
  })
  .finally(meter.writeCost);
