// `npm run check`: runs each step in scripts/check/steps.ts, stopping at the
// first that fails, as the `&&` chain it replaces did.
// `npm run check -- --skip test:mutation` leaves a step out; repeat `--skip`
// for more.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkSteps } from "./check/steps";

const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
const { values } = parseArgs({
  options: { skip: { type: "string", multiple: true } },
});
for (const step of checkSteps(scripts, values.skip)) {
  console.log(`\n> check: ${step}\n`);
  const { status } = spawnSync("npm", ["run", step], { stdio: "inherit" });
  if (status !== 0) {
    console.error(`\ncheck failed at ${step}.`);
    process.exit(status ?? 1);
  }
}
