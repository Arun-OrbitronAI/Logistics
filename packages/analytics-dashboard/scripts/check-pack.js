// @ts-check
// Packs the package as npm would publish it and checks the tarball: its
// package.json has no `source` condition left in it, every export it names is
// in the tarball, so are the README, the changelog and every guide, and the
// working package.json still has the condition.
// Run after `npm run build`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "analytics-dashboard-pack-"));
try {
  const [packed] = JSON.parse(
    execFileSync("npm", ["pack", "--json", "--pack-destination", dir], {
      encoding: "utf8",
    })
  );
  execFileSync("tar", ["-xzf", join(dir, packed.filename), "-C", dir]);
  const files = new Set(
    packed.files.map((/** @type {{ path: string }} */ file) => file.path)
  );
  const packedExports = JSON.parse(
    readFileSync(join(dir, "package", "package.json"), "utf8")
  ).exports;
  const problems = [];

  if (hasSourceCondition(packedExports)) {
    problems.push("the packed package.json still has a `source` condition");
  }
  for (const target of exportTargets(packedExports)) {
    const path = target.replace(/^\.\//, "");
    if (!files.has(path)) problems.push(`${target} is exported but not packed`);
  }
  const docs = readdirSync("docs").map((guide) => `docs/${guide}`);
  for (const doc of ["README.md", "CHANGELOG.md", ...docs]) {
    if (!files.has(doc)) problems.push(`${doc} is not packed`);
  }
  if (
    !hasSourceCondition(
      JSON.parse(readFileSync("package.json", "utf8")).exports
    )
  ) {
    problems.push("postpack did not restore the working package.json");
  }

  if (problems.length > 0) {
    console.error(`npm pack check failed:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(
    `npm pack check passed: ${files.size} files, no source condition`
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}

/**
 * Every file path an export map points at.
 * @param {unknown} exports
 * @returns {string[]}
 */
function exportTargets(exports) {
  if (typeof exports === "string") return [exports];
  if (exports === null || typeof exports !== "object") return [];
  return Object.values(exports).flatMap(exportTargets);
}

/**
 * Whether an export map has a `source` condition, at any depth.
 * @param {unknown} exports
 * @returns {boolean}
 */
function hasSourceCondition(exports) {
  if (exports === null || typeof exports !== "object") return false;
  return Object.entries(exports).some(
    ([condition, value]) => condition === "source" || hasSourceCondition(value)
  );
}
