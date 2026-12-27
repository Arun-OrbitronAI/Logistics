import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  type Commit,
  changedFiles,
  type Manifest,
  MANIFEST_DIR,
  parseManifest,
  protectedPaths,
  violations,
} from "./protect";

// Reads the repository for the acceptance guard: the manifests on disk and
// at the base, and the branch's commits since the base.

const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });

const tryGit = (cwd: string, ...args: string[]): string | undefined => {
  try {
    return git(cwd, ...args);
  } catch {
    return undefined;
  }
};

const manifestsOnDisk = (cwd: string): Manifest[] => {
  const dir = path.join(cwd, MANIFEST_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) =>
      parseManifest(fs.readFileSync(path.join(dir, name), "utf8"))
    );
};

const manifestsAt = (cwd: string, ref: string): Manifest[] =>
  (tryGit(cwd, "ls-tree", "--name-only", `${ref}:${MANIFEST_DIR}`) ?? "")
    .split("\n")
    .filter((name) => name.endsWith(".json"))
    .map((name) =>
      parseManifest(git(cwd, "show", `${ref}:${MANIFEST_DIR}/${name}`))
    );

// Oldest first, merges left out: a merge of the base brings in nothing of
// the branch's own.
const commitsSince = (cwd: string, base: string): Commit[] =>
  git(
    cwd,
    "rev-list",
    "--reverse",
    "--topo-order",
    "--no-merges",
    `${base}..HEAD`
  )
    .split("\n")
    .filter(Boolean)
    .map((sha) => ({
      sha,
      message: git(cwd, "log", "-1", "--format=%B", sha),
      files: git(
        cwd,
        "diff-tree",
        "--no-commit-id",
        "--name-only",
        "-r",
        "--root",
        sha
      )
        .split("\n")
        .filter(Boolean),
    }));

export type GuardResult = {
  problems: string[];
  /** False when the base was not found, so only the hashes were checked. */
  historyChecked: boolean;
};

export const checkAcceptance = ({
  cwd,
  base,
}: {
  cwd: string;
  base: string;
}): GuardResult => {
  const problems: string[] = [];
  const onDisk = manifestsOnDisk(cwd);
  const read = (file: string): string | undefined => {
    const full = path.join(cwd, file);
    return fs.existsSync(full) ? fs.readFileSync(full, "utf8") : undefined;
  };

  for (const manifest of onDisk) {
    for (const file of changedFiles(manifest, read)) {
      problems.push(
        `${file} is an acceptance test of #${manifest.ticket}, and it no longer matches its hash in ${MANIFEST_DIR}.`
      );
    }
  }

  if (
    tryGit(cwd, "rev-parse", "--verify", "--quiet", `${base}^{commit}`) ===
    undefined
  ) {
    return { problems, historyChecked: false };
  }

  const paths = protectedPaths([...onDisk, ...manifestsAt(cwd, base)]);
  for (const { sha, subject, files } of violations(
    commitsSince(cwd, base),
    paths
  )) {
    problems.push(
      `${sha.slice(0, 7)} "${subject}" changes acceptance tests: ${files.join(", ")}.`
    );
  }
  return { problems, historyChecked: true };
};
