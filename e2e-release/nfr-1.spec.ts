import { expect, type Locator, type Page, test } from "@playwright/test";
import { signIn } from "../e2e/sign-in";
import {
  NFR_1_CONDITIONS,
  type Nfr1Measurement,
  nfr1Failures,
} from "../scripts/release/nfr-1";

// NFR-1 on the release pull request (ADR 0023): Sam, who has both Roles and
// so the fullest Template Tab, opens the Dashboard on a throttled network
// and CPU. Run by `npm run release:nfr`, never by `npm run check`.

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: NFR_1_CONDITIONS.latencyMs,
    downloadThroughput: NFR_1_CONDITIONS.downloadBytesPerSecond,
    uploadThroughput: NFR_1_CONDITIONS.uploadBytesPerSecond,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", {
    rate: NFR_1_CONDITIONS.cpuSlowdown,
  });
}

/**
 * Waits until every Frame in the viewport has loaded: it is not busy and
 * says when it updated. A Frame below the fold mounts only as it nears the
 * viewport, so only the Frames in view count.
 */
async function framesInViewLoaded(frames: Locator) {
  await expect
    .poll(
      () =>
        frames.evaluateAll((articles) => {
          const inView = articles.filter((article) => {
            const box = article.getBoundingClientRect();
            return box.top < window.innerHeight && box.bottom > 0;
          });
          return (
            inView.length > 0 &&
            inView.every(
              (article) =>
                article.getAttribute("aria-busy") !== "true" &&
                /Updated/.test(article.textContent ?? "")
            )
          );
        }),
      { timeout: 30_000, intervals: [50] }
    )
    .toBe(true);
}

test("the Dashboard opens within NFR-1's budgets on slow 4G and a slow CPU", async ({
  page,
}) => {
  // Room for both 30 s waits, so a slow release fails on its budgets, with
  // its times, not on Playwright's 30 s test timeout.
  test.setTimeout(90_000);
  await signIn(page, "Sam Member");
  await throttle(page);

  const start = Date.now();
  await page.goto("/dashboard", { waitUntil: "commit" });
  const frames = page
    .getByRole("region", { name: "Dashboard" })
    .getByRole("article");
  await expect(frames.first()).toBeVisible({ timeout: 30_000 });
  const firstFrameShownMs = Date.now() - start;
  await framesInViewLoaded(frames);
  const framesInViewLoadedMs = Date.now() - start;

  const measured: Nfr1Measurement = { firstFrameShownMs, framesInViewLoadedMs };
  // The times reach the report, so a passing release shows its margin.
  test.info().annotations.push({
    type: "NFR-1",
    description: JSON.stringify(measured),
  });
  expect(nfr1Failures(measured)).toEqual([]);
});
