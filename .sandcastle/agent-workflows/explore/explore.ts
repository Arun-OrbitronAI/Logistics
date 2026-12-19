import * as path from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { noSandbox } from "@ai-hero/sandcastle/sandboxes/no-sandbox";
import { claudeAgent, writeJson } from "../shared/common";
import { meterCost } from "../shared/cost";
import { extractionPrompt } from "../shared/extraction-prompt";
import { runWithExtraction } from "../shared/run-with-extraction";
import { explorePlanSchema } from "./plan-schema";

// Both passes report a cost. The meter adds them up.
const meter = meterCost("explore");
const result = await runWithExtraction({
  name: "explore",
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: meter.logging,
  promptFile: path.join(import.meta.dirname, "prompt.md"),
  output: sandcastle.Output.object({ tag: "plan", schema: explorePlanSchema }),
  extractionPrompt: extractionPrompt("plan", explorePlanSchema),
}).finally(meter.writeCost);

writeJson("plan.json", result.output);
