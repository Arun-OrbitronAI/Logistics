import {
  execFileSync,
  type SpawnSyncOptions,
  spawnSync,
} from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { noSandbox } from "@ai-hero/sandcastle/sandboxes/no-sandbox";
import { claudeAgent, outputDir, required } from "../shared/common";
import { meterCost } from "../shared/cost";
import {
  buildManifest,
  changedPaths,
  commitMessage,
  isAcceptanceTest,
  isPlaywrightTest,
  manifestPath,
  notFailingInPlaywright,
  notFailingInVitest,
  ticketTitle,
} from "./protect";

// The acceptance step: runs before implement, on the ticket's branch. The
// agent turns the ticket's acceptance criteria into tests at the spec's
// seams and leaves them uncommitted. This script then checks that they are
// only tests, that every one of them fails on main as it is, and commits
// them with their manifest. From then on `npm run lint:acceptance` fails any
// later commit that changes them (ADR 0015).

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const ticket = Number(required("TICKET"));
if (!Number.isInteger(ticket) || ticket <= 0) {
  fail(`TICKET must be an issue number, not '${process.env.TICKET}'.`);
}

/** Where the workflow writes the ticket, as the prompts say. */
const TICKET_FILE = "/tmp/ticket.md";

const meter = meterCost("acceptance");
await sandcastle
  .run({
    name: "acceptance",
    agent: claudeAgent(),
    sandbox: noSandbox(),
    logging: meter.logging,
    promptFile: path.join(import.meta.dirname, "prompt.md"),
  })
  .finally(meter.writeCost);

// 1. Only tests, and only at the seams.
const changed = changedPaths(
  execFileSync(
    "git",
    ["status", "--porcelain=v1", "-z", "--untracked-files=all"],
    { encoding: "utf8" }
  )
);
if (changed.length === 0)
  fail(`The agent wrote no acceptance tests for #${ticket}.`);
const strays = changed.filter((file) => !isAcceptanceTest(file));
if (strays.length > 0) {
  fail(`Not acceptance tests at the spec's seams: ${strays.join(", ")}.`);
}

// 2. Red before green: every test fails before the implementation exists.
const run = (command: string[], options: SpawnSyncOptions) => {
  const result = spawnSync("npx", command, options);
  if (result.error)
    fail(`Could not run ${command[0]}: ${result.error.message}`);
  return result;
};
const report = path.join(outputDir(), "acceptance-report.json");
const unit = changed.filter((file) => !isPlaywrightTest(file));
if (unit.length > 0) {
  fs.rmSync(report, { force: true });
  run(["vitest", "run", "--reporter=json", `--outputFile=${report}`, ...unit], {
    stdio: "inherit",
  });
  if (!fs.existsSync(report)) fail("Vitest wrote no report.");
  const passing = notFailingInVitest(
    JSON.parse(fs.readFileSync(report, "utf8")),
    unit
  );
  if (passing.length > 0) {
    fail(
      `These do not fail before #${ticket} is built:\n  ${passing.join("\n  ")}`
    );
  }
}
const browser = changed.filter(isPlaywrightTest);
if (browser.length > 0) {
  const { stdout } = run(
    ["playwright", "test", "--reporter=json", ...browser],
    {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    }
  );
  if (!stdout) fail("Playwright wrote no report.");
  const problems = notFailingInPlaywright(JSON.parse(String(stdout)));
  if (problems.length > 0) {
    fail(
      `The Playwright tests are not red before #${ticket} is built: ${problems.join(", ")}.`
    );
  }
}

// 3. The manifest, and one commit with the trailer, through the hook.
const manifest = buildManifest(
  ticket,
  changed.map((file) => ({
    path: file,
    content: fs.readFileSync(file, "utf8"),
  }))
);
fs.mkdirSync(path.dirname(manifestPath(ticket)), { recursive: true });
fs.writeFileSync(
  manifestPath(ticket),
  `${JSON.stringify(manifest, null, 2)}\n`
);

const title = ticketTitle(fs.readFileSync(TICKET_FILE, "utf8"));
execFileSync("git", ["add", manifestPath(ticket), ...changed], {
  stdio: "inherit",
});
execFileSync("git", ["commit", "--quiet", "-m", commitMessage(ticket, title)], {
  stdio: "inherit",
});
