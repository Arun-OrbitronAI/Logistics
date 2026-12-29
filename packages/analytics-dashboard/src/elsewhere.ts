import type { DashboardDocument, Tab } from "./document";

/** The Tabs another window or device deleted and added. */
export type TabsElsewhere = { deleted: Tab[]; added: Tab[] };

const has = ({ tabs }: DashboardDocument, tabId: string) =>
  tabs.some(({ id }) => id === tabId);

/**
 * What `stored` did to the Tabs since `synced`, the document both sides
 * started from, as far as keeping `mine` would undo it: a Tab the User
 * deleted here too is not named.
 */
export function tabsElsewhere(
  synced: DashboardDocument,
  stored: DashboardDocument,
  mine: DashboardDocument
): TabsElsewhere {
  return {
    deleted: mine.tabs.filter(({ id }) => has(synced, id) && !has(stored, id)),
    added: stored.tabs.filter(({ id }) => !has(synced, id)),
  };
}

/** Whether two documents hold the same Tabs, whichever Tab each shows. */
export function sameTabs(a: DashboardDocument, b: DashboardDocument): boolean {
  return JSON.stringify(a.tabs) === JSON.stringify(b.tabs);
}
