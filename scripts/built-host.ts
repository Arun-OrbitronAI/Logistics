/**
 * The built reference host as a test run serves it: `npm run start` on a
 * port of the run's own, from a database file of the run's own, so it never
 * touches the one `npm run dev` uses. Playwright (`playwright.config.ts`) and
 * Bombadil (`scripts/explore.ts`) both serve it this way.
 */

/** The environment a run named `name` seeds and serves the host with. */
export function builtHostEnvironment(
  name: string,
  port: number
): Record<string, string> {
  return {
    DATABASE_PATH: `${name}.db`,
    PORT: String(port),
    // Production refuses to start without a session secret. This one signs
    // only the run's own cookies.
    SESSION_SECRET: `${name}-only-session-secret`,
  };
}

/** The host's sign-in page on `port`: the first page it answers. */
export function signInUrl(port: number): string {
  return `http://localhost:${port}/login`;
}
