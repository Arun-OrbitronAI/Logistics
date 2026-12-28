/**
 * How `scripts/explore.ts` runs Bombadil against the reference host.
 *
 * Pure: the commands and settings only, so a test can check them without
 * starting a server or a browser.
 */

/** Where the host is served for the exploration: a port of its own. */
export const EXPLORE_PORT = 5182;

/** The exploration's own database file, seeded fresh for each run. */
export const EXPLORE_DATABASE = "explore.db";

/** The trace Bombadil writes, to inspect or reproduce a run. */
export const EXPLORE_TRACE = "reports/explore/trace.bin";

/** How long Bombadil explores when no time limit is given. */
export const DEFAULT_TIME_LIMIT = "10m";

/**
 * The time limit to explore for: a whole number with a unit Bombadil reads
 * (s, m, h or d). Blank means `DEFAULT_TIME_LIMIT`; anything else throws.
 */
export function timeLimit(value: string | undefined): string {
  const limit = value?.trim() || DEFAULT_TIME_LIMIT;
  if (!/^[1-9]\d*[smhd]$/.test(limit)) {
    throw new Error(
      `"${limit}" is not a time limit: write a whole number and s, m, h or d, such as 10m.`
    );
  }
  return limit;
}

/** The environment the host is seeded and served with. */
export function hostEnvironment(): Record<string, string> {
  return {
    DATABASE_PATH: EXPLORE_DATABASE,
    PORT: String(EXPLORE_PORT),
    // Production refuses to start without a session secret. This one signs
    // only the exploration's own cookies.
    SESSION_SECRET: "explore-only-session-secret",
  };
}

/** The page the exploration starts on: sign-in, so it picks its own User. */
export function origin(): string {
  return `http://localhost:${EXPLORE_PORT}/login`;
}

/**
 * Bombadil's arguments: explore from `origin()` with the properties in
 * `spec`, headless and without Chrome's sandbox (which CI runners refuse),
 * stopping at the first property that fails or at `limit`. It writes its
 * trace to `EXPLORE_TRACE`, replacing the last run's.
 */
export function bombadilArgs(spec: string, limit: string): string[] {
  return [
    "browser",
    "test",
    origin(),
    spec,
    "--headless",
    "--no-sandbox",
    "--no-screenshots",
    "--exit-on-violation",
    "--time-limit",
    limit,
    "--output-path",
    EXPLORE_TRACE,
    "--output-path-overwrite",
  ];
}
