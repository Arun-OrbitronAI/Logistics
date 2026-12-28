/**
 * What the exploration reads off the host's page in each state, for the
 * properties in `spec.ts`.
 *
 * Pure functions of a `Document`, so a test can build a page in jsdom and
 * check them without a browser or Bombadil. Each reads what a User sees: the
 * Dashboard region, its tab bar, the text a Frame shows. The words are the
 * framework's English defaults; the host passes no `messages`.
 */

/** The Frame's words for a Widget whose data did not load or refresh. */
export const FAILED_FRAME_TEXT = [
  "This widget could not load.",
  "Could not refresh: this data may be out of date.",
] as const;

/** The Dashboard's words for a Dashboard document it could not load. */
export const LOAD_FAILED_TEXT = "Your Dashboard could not be loaded.";

/** The conflict dialog's title: a save met a change made elsewhere. */
export const CONFLICT_TEXT = "Your Dashboard changed somewhere else";

/** One Dashboard's tab bar: how many Tabs it lists and how many are shown. */
export type TabBar = { tabs: number; shown: number };

function dashboards(document: Document): Element[] {
  return [...document.querySelectorAll('section[aria-label="Dashboard"]')];
}

/**
 * How many elements under `root` match, leaving out inert ones. While a
 * Movable is dragged, dnd-kit keeps its place with an inert copy of it, which
 * no User can see or reach.
 */
function countReachable(root: Element, selector: string): number {
  return [...root.querySelectorAll(selector)].filter(
    (element) => element.closest("[inert]") === null
  ).length;
}

/** Each Dashboard's tab bar on the page, in page order. */
export function tabBars(document: Document): TabBar[] {
  return dashboards(document).flatMap((dashboard) =>
    [...dashboard.querySelectorAll('nav[aria-label="Tabs"]')].map((nav) => ({
      tabs: countReachable(nav, "li[data-movable]"),
      shown: countReachable(nav, '[aria-current="page"]'),
    }))
  );
}

/** A tab bar lists at least one Tab and shows exactly one of them. */
export function tabBarIsWhole({ tabs, shown }: TabBar): boolean {
  return tabs > 0 && shown === 1;
}

/**
 * The titles of the Frames that say their Widget failed, in page order. The
 * title is the Frame's accessible name (`aria-labelledby`).
 */
export function failedFrames(document: Document): string[] {
  return dashboards(document).flatMap((dashboard) =>
    [...dashboard.querySelectorAll("article")]
      .filter((frame) =>
        FAILED_FRAME_TEXT.some((text) => frame.textContent.includes(text))
      )
      .map((frame) => frameTitle(document, frame))
  );
}

function frameTitle(document: Document, frame: Element): string {
  const id = frame.getAttribute("aria-labelledby");
  const title = id ? document.getElementById(id)?.textContent : null;
  return title?.trim() || "(untitled)";
}

function dashboardsSay(document: Document, text: string): boolean {
  return dashboards(document).some((dashboard) =>
    dashboard.textContent.includes(text)
  );
}

/** Whether a Dashboard on the page could not load its Dashboard document. */
export function dashboardLoadFailed(document: Document): boolean {
  return dashboardsSay(document, LOAD_FAILED_TEXT);
}

/** Whether a Dashboard on the page shows the conflict dialog. */
export function saveConflicted(document: Document): boolean {
  return dashboardsSay(document, CONFLICT_TEXT);
}

/**
 * Whether the page is the host's own Dashboard, where every Widget reads
 * real data: read from its heading, as a User does. The `/states` page shows
 * failures on purpose, and while the router moves between the two the URL
 * can name one page while the other is still drawn.
 */
export function isHostDashboard(document: Document): boolean {
  return document.querySelector("main h1")?.textContent.trim() === "Dashboard";
}

/**
 * The HTTP status of every response the page has had: the page itself, then
 * each fetch it made since, such as a Widget's data or a Dashboard save. A
 * response whose status was not read is 0.
 */
export function responseStatuses(performance: Performance): number[] {
  return [
    ...performance.getEntriesByType("navigation"),
    ...performance.getEntriesByType("resource"),
  ].map((entry) =>
    "responseStatus" in entry && typeof entry.responseStatus === "number"
      ? entry.responseStatus
      : 0
  );
}

/**
 * Whether an HTTP status says the server failed. A 4xx is the host
 * answering on purpose: a blank title (400), another User's Task (403), a
 * Task already deleted (404).
 */
export function isServerError(status: number): boolean {
  return status >= 500;
}
