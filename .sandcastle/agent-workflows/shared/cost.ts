import * as fs from "node:fs";
import * as path from "node:path";
import type { AgentStreamEvent, LoggingOption } from "@ai-hero/sandcastle";
import { outputDir } from "./common";

// Claude Code ends every `--print` run with one `result` event, and that
// event carries `total_cost_usd`. Sandcastle reads only the result text, but
// it hands every raw stdout line to `onAgentStreamEvent`, its supported hook
// for forwarding the agent's stream. The hook exists only when logging goes
// to a file, so the agent's text and tool calls are echoed to stdout here,
// where the Actions log shows them as before.

/** The cost in one stdout line: a Claude Code `result` event, or nothing. */
export const costOf = (line: string): number | undefined => {
  try {
    const event: unknown = JSON.parse(line);
    if (typeof event !== "object" || event === null) return undefined;
    if (!("type" in event) || event.type !== "result") return undefined;
    if (!("total_cost_usd" in event)) return undefined;
    const cost = event.total_cost_usd;
    return typeof cost === "number" && Number.isFinite(cost) ? cost : undefined;
  } catch {
    return undefined;
  }
};

/** The line every factory comment, PR body and job summary carries. */
export const costLine = (usd: number | undefined): string =>
  usd === undefined
    ? "Agent run cost (from the run): not captured, see the logs"
    : `Agent run cost (from the run): $${usd.toFixed(2)} estimated`;

const echo = (event: AgentStreamEvent): void => {
  if (event.type === "text") process.stdout.write(event.message);
  if (event.type === "toolCall") {
    process.stdout.write(`\n> ${event.name} ${event.formattedArgs}\n`);
  }
};

// One meter per script. Pass `logging` to every `run()` of the script: both
// passes of `runWithExtraction` share it, so their costs add up. Call
// `writeCost` once at the end, however the run ended: it writes the line to
// $OUTPUT_DIR/agent-cost.md, which the workflow reads.
export const meterCost = (name: string) => {
  let total: number | undefined;
  const logging: LoggingOption = {
    type: "file",
    path: path.join(outputDir(), `${name}.log`),
    onAgentStreamEvent: (event) => {
      echo(event);
      if (event.type !== "raw") return;
      const cost = costOf(event.line);
      if (cost !== undefined) total = (total ?? 0) + cost;
    },
  };
  const writeCost = (): void => {
    fs.mkdirSync(outputDir(), { recursive: true });
    fs.writeFileSync(
      path.join(outputDir(), "agent-cost.md"),
      `${costLine(total)}\n`
    );
  };
  return { logging, writeCost };
};
