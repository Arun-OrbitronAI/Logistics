import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { costLine, costOf, meterCost } from "./cost";

const result = (cost: unknown) =>
  JSON.stringify({ type: "result", result: "done", total_cost_usd: cost });

const raw = (line: string) =>
  ({ type: "raw", line, iteration: 1, timestamp: new Date(0) }) as const;

describe("costOf", () => {
  it("reads total_cost_usd from a result event", () => {
    expect(costOf(result(1.2345))).toBe(1.2345);
  });

  it("ignores every other line", () => {
    expect(costOf('{"type":"assistant","total_cost_usd":3}')).toBeUndefined();
    expect(costOf('{"type":"result"}')).toBeUndefined();
    expect(costOf(result("3"))).toBeUndefined();
    expect(costOf("null")).toBeUndefined();
    expect(costOf("not json")).toBeUndefined();
  });
});

describe("costLine", () => {
  it("rounds to cents and says it is an estimate", () => {
    expect(costLine(1.235)).toBe(
      "Agent run cost (from the run): $1.24 estimated"
    );
    expect(costLine(0)).toBe("Agent run cost (from the run): $0.00 estimated");
  });

  it("says so when no result event was seen", () => {
    expect(costLine(undefined)).toBe(
      "Agent run cost (from the run): not captured, see the logs"
    );
  });
});

describe("meterCost", () => {
  let dir: string;
  const before = process.env.OUTPUT_DIR;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "cost-"));
    process.env.OUTPUT_DIR = dir;
  });

  afterEach(() => {
    // Assigning undefined to process.env stores the string "undefined".
    if (before === undefined) delete process.env.OUTPUT_DIR;
    else process.env.OUTPUT_DIR = before;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const written = () =>
    fs.readFileSync(path.join(dir, "agent-cost.md"), "utf8");

  it("adds up both passes and writes the line", () => {
    const { logging, writeCost } = meterCost("review");
    if (logging.type !== "file") throw new Error("expected file logging");
    expect(logging.path).toBe(path.join(dir, "review.log"));
    logging.onAgentStreamEvent?.(raw(result(1.5)));
    logging.onAgentStreamEvent?.(raw('{"type":"assistant"}'));
    logging.onAgentStreamEvent?.(raw(result(0.25)));
    writeCost();
    expect(written()).toBe("Agent run cost (from the run): $1.75 estimated\n");
  });

  it("writes 'not captured' when the agent never finished", () => {
    meterCost("implement").writeCost();
    expect(written()).toBe(
      "Agent run cost (from the run): not captured, see the logs\n"
    );
  });
});
