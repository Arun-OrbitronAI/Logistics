// `prepack` and `postpack`. The `source` export condition points the host and
// the tests at `src/` (ADR 0012); a published package has no `src/`, so the packed
// package.json must not carry it. `strip` saves package.json aside and writes
// it without the condition; `restore` puts the saved one back.
//
//   node scripts/strip-source.ts strip | restore
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The export map with every `source` condition removed, at any depth. */
export function stripSourceCondition(exports: unknown): unknown {
  if (exports === null || typeof exports !== "object") return exports;
  if (Array.isArray(exports)) return exports.map(stripSourceCondition);
  return Object.fromEntries(
    Object.entries(exports)
      .filter(([condition]) => condition !== "source")
      .map(([key, value]) => [key, stripSourceCondition(value)])
  );
}

const PACKAGE_JSON = "package.json";
const SAVED = "package.json.prepack";

function run(command: string | undefined) {
  if (command === "strip") {
    const pkg = JSON.parse(readFileSync(PACKAGE_JSON, "utf8"));
    renameSync(PACKAGE_JSON, SAVED);
    const stripped = { ...pkg, exports: stripSourceCondition(pkg.exports) };
    writeFileSync(PACKAGE_JSON, `${JSON.stringify(stripped, null, 2)}\n`);
  } else if (command === "restore") {
    if (existsSync(SAVED)) renameSync(SAVED, PACKAGE_JSON);
  } else {
    throw new Error(`Expected "strip" or "restore", got "${command}"`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) run(process.argv[2]);
