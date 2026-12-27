import { z } from "zod";

/** The search parameter that names the Tab the Dashboard page shows. */
export const TAB_PARAM = "tab";

const tabIdSchema = z.string().min(1);

/**
 * The Tab `?tab=` names, or none when it is missing or empty: the Dashboard
 * then shows the Tab its document last had active. A name of no Tab shows
 * the first Tab; the framework decides that, not the page.
 */
export function activeTabFrom(search: URLSearchParams): string | undefined {
  const parsed = tabIdSchema.safeParse(search.get(TAB_PARAM));
  return parsed.success ? parsed.data : undefined;
}

/** The same search parameters, naming `tabId` as the Tab to show. */
export function withActiveTab(
  search: URLSearchParams,
  tabId: string
): URLSearchParams {
  const next = new URLSearchParams(search);
  next.set(TAB_PARAM, tabId);
  return next;
}
