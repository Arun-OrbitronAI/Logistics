/**
 * `npm run release:react-matrix`: the package's tests on each React in
 * `reactMatrix` (scripts/release/react-matrix.ts, ADR 0023), then React put
 * back to the version the lockfile pins.
 *
 * Each version is installed with `--no-save`, so package.json and the
 * lockfile never change. The run stops at the first version whose tests
 * fail, and puts React back either way.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { reactMatrix } from "./release/react-matrix";

function npm(args: string[]) {
  const { status } = spawnSync("npm", args, { stdio: "inherit" });
  if (status !== 0) throw new Error(`npm ${args.join(" ")} failed.`);
}

function installReact(version: string) {
  npm([
    "install",
    "--no-save",
    "--ignore-scripts",
    `react@${version}`,
    `react-dom@${version}`,
  ]);
}

function installedReact(): string {
  return JSON.parse(readFileSync("node_modules/react/package.json", "utf8"))
    .version;
}

const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const pinned: string = lock.packages["node_modules/react"].version;
const published: string[] = JSON.parse(
  execFileSync("npm", ["view", "react", "versions", "--json"], {
    encoding: "utf8",
  })
);
const versions = reactMatrix(published);
console.log(
  `React matrix: ${versions.join(", ")} (the lockfile pins ${pinned})`
);

const results: string[] = [];
let failed = false;
try {
  for (const version of versions) {
    installReact(version);
    if (installedReact() !== version) {
      throw new Error(`Asked for React ${version}, got ${installedReact()}.`);
    }
    console.log(`\n> React ${version}: the package's tests\n`);
    const { status } = spawnSync(
      "npx",
      ["vitest", "run", "--project", "analytics-dashboard"],
      { stdio: "inherit" }
    );
    results.push(`React ${version}: ${status === 0 ? "pass" : "FAIL"}`);
    if (status !== 0) {
      failed = true;
      break;
    }
  }
} finally {
  installReact(pinned);
}

console.log(`\n${results.join("\n")}`);
process.exit(failed ? 1 : 0);
