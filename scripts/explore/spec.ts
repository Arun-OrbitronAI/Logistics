/**
 * The properties Bombadil checks while it explores the reference host
 * (`npm run test:explore`, `scripts/explore.ts`). Bombadil bundles this file
 * and checks every exported formula in every state it reaches. Its default
 * actions (clicks, typing, scrolling, Back, Reload) drive the page.
 *
 * Bombadil's default properties, but for its `noHttpErrorCodes`: no uncaught
 * exception, no unhandled rejection, nothing logged at error level. The host
 * answers some 4xx on purpose, so `noServerErrors` takes its place. Then the
 * host's own, read off the page by `observations.ts`.
 */
import { always, eventually, now } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";
import {
  dashboardLoadFailed,
  failedFrames,
  isHostDashboard,
  isServerError,
  saveConflicted,
  tabBarIsWhole,
  tabBars,
} from "./observations.ts";

export {
  defaultActions,
  noConsoleErrors,
  noUncaughtExceptions,
  noUnhandledPromiseRejections,
} from "@antithesishq/bombadil/browser/defaults";

const bars = extract((state) => tabBars(state.document));
const onHostDashboard = extract((state) => isHostDashboard(state.document));
const status = extract((state) => {
  const [navigation] = state.window.performance.getEntriesByType("navigation");
  return navigation instanceof PerformanceNavigationTiming
    ? navigation.responseStatus
    : 0;
});
const failed = extract((state) => failedFrames(state.document));
const loadFailed = extract((state) => dashboardLoadFailed(state.document));
const conflicted = extract((state) => saveConflicted(state.document));

/** The server never fails a page: no 5xx. */
export const noServerErrors = always(() => !isServerError(status.current));

/** A Dashboard keeps at least one Tab, and shows exactly one. */
export const everyTabBarShowsOneTab = always(() =>
  bars.current.every(tabBarIsWhole)
);

/** On the host's Dashboard, some Widget says its data failed. */
const widgetFailed = () => onHostDashboard.current && failed.current.length > 0;

/**
 * On the host's Dashboard no Widget stays failed: every Widget's data loads
 * and refreshes. Like the Dashboard's own read below, a Widget's can fail for
 * a moment when the User signs out while it loads.
 */
export const noWidgetStaysFailed = always(
  now(widgetFailed).implies(
    eventually(() => !widgetFailed()).within(5, "seconds")
  )
);

/**
 * A Dashboard that could not load its document does not stay that way. It
 * can fail for a moment: signing out while it loads answers its read with
 * 401 until the sign-in page replaces it.
 */
export const noDashboardStaysUnloaded = always(
  now(() => loadFailed.current).implies(
    eventually(() => !loadFailed.current).within(5, "seconds")
  )
);

/** One User in one browser: no save meets a change made somewhere else. */
export const noSaveConflicts = always(() => !conflicted.current);
