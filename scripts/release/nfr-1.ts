/**
 * NFR-1: the Dashboard opens fast on a slow connection and a slow device.
 *
 * The release pull request runs `npm run release:nfr`, a Playwright run of
 * the built host with the network and CPU throttled to these conditions, and
 * fails when a measured time is over its budget. ADR 0023 records why these
 * numbers.
 */

/** The throttling, as Chrome DevTools Protocol's `Network` and `Emulation` take it. */
export const NFR_1_CONDITIONS = {
  /** Round-trip latency added to every request, in milliseconds. */
  latencyMs: 150,
  /** Lighthouse's "slow 4G": 1.6 Mbit/s down, 750 kbit/s up, in bytes per second. */
  downloadBytesPerSecond: (1600 * 1024) / 8,
  uploadBytesPerSecond: (750 * 1024) / 8,
  /** A mid-range device: the CPU four times slower than the runner's. */
  cpuSlowdown: 4,
} as const;

/** What the run measures, from the start of the navigation to `/dashboard`. */
export type Nfr1Measurement = {
  /** The active Tab's first Frame is on screen. */
  firstFrameShownMs: number;
  /** Every Frame in the viewport has left its loading state. */
  framesInViewLoadedMs: number;
};

export const NFR_1_BUDGETS_MS: Nfr1Measurement = {
  firstFrameShownMs: 3000,
  framesInViewLoadedMs: 5000,
};

const LABELS: Record<keyof Nfr1Measurement, string> = {
  firstFrameShownMs: "First Frame shown",
  framesInViewLoadedMs: "Frames in view loaded",
};

/**
 * One line for each measured time over its budget; none when NFR-1 holds.
 * A time equal to its budget is within it.
 */
export function nfr1Failures(
  measured: Nfr1Measurement,
  budgets: Nfr1Measurement = NFR_1_BUDGETS_MS
): string[] {
  return (Object.keys(LABELS) as (keyof Nfr1Measurement)[])
    .filter((key) => measured[key] > budgets[key])
    .map(
      (key) =>
        `${LABELS[key]}: ${Math.round(measured[key])} ms, over the ${budgets[key]} ms budget`
    );
}
