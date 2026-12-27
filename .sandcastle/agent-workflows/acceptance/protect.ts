import { createHash } from "node:crypto";
import { z } from "zod";

// A ticket's acceptance tests, written by the acceptance step before the
// implementer starts, and fixed from then on (ADR 0015). This file holds the
// rules; `history.ts` reads git, and `acceptance.ts` runs the step.

/** Where each ticket's manifest lives, one file per ticket. */
export const MANIFEST_DIR = ".sandcastle/acceptance";

/** The trailer that marks a commit of the acceptance step. */
export const TRAILER = "Acceptance-Tests";

export const manifestPath = (ticket: number): string =>
  `${MANIFEST_DIR}/ticket-${ticket}.json`;

const manifestSchema = z.object({
  ticket: z.number().int().positive(),
  files: z
    .array(z.object({ path: z.string().min(1), sha256: z.string().length(64) }))
    .min(1),
});

export type Manifest = z.infer<typeof manifestSchema>;

export const parseManifest = (text: string): Manifest =>
  manifestSchema.parse(JSON.parse(text));

export const sha256 = (content: string): string =>
  createHash("sha256").update(content).digest("hex");

export const buildManifest = (
  ticket: number,
  files: { path: string; content: string }[]
): Manifest => ({
  ticket,
  files: files.map(({ path, content }) => ({ path, sha256: sha256(content) })),
});

// The seams the spec names: `<Dashboard>` and the document model in jsdom,
// and the host in Playwright. A test anywhere else is not an acceptance test.
const SEAMS = [
  /^packages\/analytics-dashboard\/src\/.+\.acceptance\.test\.tsx?$/,
  /^app\/.+\.acceptance\.test\.tsx?$/,
  /^e2e\/.+\.acceptance\.spec\.ts$/,
];

export const isAcceptanceTest = (path: string): boolean =>
  SEAMS.some((seam) => seam.test(path));

export const isPlaywrightTest = (path: string): boolean =>
  path.startsWith("e2e/");

/** The message of a commit the acceptance step makes for a ticket. */
export const commitMessage = (ticket: number, title: string): string =>
  `Write the acceptance tests for #${ticket}: ${title}\n\n${TRAILER}: #${ticket}\n`;

export const isAcceptanceCommit = (message: string): boolean =>
  new RegExp(`^${TRAILER}: #\\d+$`, "m").test(message);

/** Each file of a manifest whose content no longer matches its hash. */
export const changedFiles = (
  manifest: Manifest,
  read: (path: string) => string | undefined
): string[] =>
  manifest.files
    .filter(({ path, sha256: hash }) => {
      const content = read(path);
      return content === undefined || sha256(content) !== hash;
    })
    .map(({ path }) => path);

/** Every path no implement or review commit may touch. */
export const protectedPaths = (manifests: Manifest[]): Set<string> =>
  new Set(manifests.flatMap(({ files }) => files.map(({ path }) => path)));

const isProtected = (path: string, paths: Set<string>): boolean =>
  paths.has(path) || path.startsWith(`${MANIFEST_DIR}/`);

export type Commit = { sha: string; message: string; files: string[] };

export type Violation = { sha: string; subject: string; files: string[] };

// The commits on a branch, oldest first. Only the acceptance step's commits,
// which come first on the branch, may touch the tests. A commit carrying the
// trailer after any other commit is not the acceptance step's, so it gets no
// pass: the step always runs before implement.
export const violations = (
  commits: Commit[],
  paths: Set<string>
): Violation[] => {
  const firstOther = commits.findIndex(
    ({ message }) => !isAcceptanceCommit(message)
  );
  const checked = firstOther === -1 ? [] : commits.slice(firstOther);
  return checked
    .map(({ sha, message, files }) => ({
      sha,
      subject: message.split("\n")[0],
      files: files.filter((file) => isProtected(file, paths)),
    }))
    .filter(({ files }) => files.length > 0);
};

// `vitest run --reporter=json`. Red means failed: a skipped or todo test
// would pass in CI forever without checking anything. A file that fails to
// import has no assertions, and counts as failing. A file Vitest did not run
// is not red: it checks nothing.
const vitestReport = z.object({
  testResults: z.array(
    z.object({
      name: z.string(),
      assertionResults: z.array(
        z.object({ fullName: z.string(), status: z.string() })
      ),
    })
  ),
});

const isReportOf = (name: string, file: string): boolean =>
  name === file || name.endsWith(`/${file}`);

/**
 * Each test in a Vitest JSON report that did not fail, with its status, and
 * each of `files` the report has no result for.
 */
export const notFailingInVitest = (
  report: unknown,
  files: string[]
): string[] => {
  const { testResults } = vitestReport.parse(report);
  const notRun = files
    .filter((file) => !testResults.some(({ name }) => isReportOf(name, file)))
    .map((file) => `${file} (not run)`);
  const notFailing = testResults
    .flatMap(({ assertionResults }) => assertionResults)
    .filter(({ status }) => status !== "failed")
    .map(({ fullName, status }) => `${fullName} (${status})`);
  return [...notRun, ...notFailing];
};

const playwrightReport = z.object({
  stats: z.object({
    expected: z.number(),
    unexpected: z.number(),
    skipped: z.number(),
    flaky: z.number(),
  }),
});

/**
 * Why a Playwright JSON report is not red: tests that passed, were flaky or
 * skipped, or no test that failed at all, which means none ran.
 */
export const notFailingInPlaywright = (report: unknown): string[] => {
  const { expected, unexpected, skipped, flaky } =
    playwrightReport.parse(report).stats;
  const notFailing = expected + skipped + flaky;
  if (notFailing > 0)
    return [`${notFailing} tests passed, were flaky or were skipped`];
  if (unexpected === 0) return ["no test ran"];
  return [];
};

/**
 * The paths in `git status --porcelain=v1 -z` output. A rename or copy
 * gives both its paths, so a moved file outside the seams is still caught.
 */
export const changedPaths = (porcelain: string): string[] => {
  const entries = porcelain.split("\0").filter(Boolean);
  const paths: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const status = entries[i].slice(0, 2);
    paths.push(entries[i].slice(3));
    if (/[RC]/.test(status)) paths.push(entries[++i]);
  }
  return paths;
};

/** A ticket's title: the first line of its Markdown, without the `#`. */
export const ticketTitle = (markdown: string): string =>
  markdown.split("\n")[0].replace(/^#\s*/, "").trim();
