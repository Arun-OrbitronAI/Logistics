// `npm run check`: runs each step in scripts/check/steps.ts, stopping at the
// first that fails, as the `&&` chain it replaces did.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { checkSteps } from "./check/steps";

const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
for (const step of checkSteps(scripts)) {
  console.log(`\n> check: ${step}\n`);
  const { status } = spawnSync("npm", ["run", step], { stdio: "inherit" });
  if (status !== 0) {
    console.error(`\ncheck failed at ${step}.`);
    process.exit(status ?? 1);
  }
}
