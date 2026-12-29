/**
 * Every piece of the framework's own text, by key. A string is shown as it
 * is; a function is called with what the text names, so a translation puts
 * it where its language does. The Base Widgets' default labels are here too
 * (ADR 0020). A Widget's title and description, and the labels of its data,
 * are the Product's, given at registration, and are not.
 */
export type Messages = {
  /** The Dashboard's accessible name. */
  dashboard: string;
  loadingDashboard: string;
  dashboardLoadFailed: string;
  retry: string;
  saving: string;
  saved: string;
  saveRetrying: string;
  saveConflict: string;
  retryNow: string;
  newerRelease: string;
  /** The tab bar's accessible name. */
  tabs: string;
  addTab: string;
  /** The name a new Tab gets: the first count no Tab's name uses yet. */
  newTabName: (count: number) => string;
  tabSettings: string;
  tabName: string;
  tabNameBlank: string;
  rename: string;
  deleteTab: string;
  keepsOneTab: string;
  /** Asks before a Tab and its Placements go. */
  confirmDeleteTab: (tabName: string) => string;
  deleteTabWarning: string;
  delete: string;
  cancel: string;
  customize: string;
  done: string;
  addWidgets: string;
  noPlacements: string;
  /** The Catalog's list of Widgets. */
  widgets: string;
  noWidgetsToAdd: string;
  addTo: string;
  add: string;
  conflict: string;
  savedElsewhere: string;
  deletedElsewhere: string;
  /** Names a Tab a conflict would bring back if the User keeps theirs. */
  tabDeletedElsewhere: (tabName: string) => string;
  /** Names a Tab a conflict would remove if the User keeps theirs. */
  tabAddedElsewhere: (tabName: string) => string;
  /** The Dashboard shown was replaced by one saved elsewhere. */
  updatedElsewhere: string;
  useStored: string;
  keepMine: string;
  loadingPlacement: string;
  placementFailed: string;
  noData: string;
  /** The refresh button, naming the Widget. */
  refresh: (widgetTitle: string) => string;
  /** The remove button, naming the Widget. */
  remove: (widgetTitle: string) => string;
  stale: string;
  /** When a Placement last refreshed, given as a time in the `locale`. */
  updated: (time: string) => string;
  /** The buttons that open the Move menus and *Copy to tab*. */
  move: string;
  moveTab: string;
  copyToTab: string;
  /** What those buttons are called, naming what they move or copy. */
  moveWidget: (widgetTitle: string) => string;
  /** The _Move tab_ button, naming the Tab. */
  moveTabNamed: (tabName: string) => string;
  /** The _Copy to tab_ button, naming the Widget. */
  copyWidget: (widgetTitle: string) => string;
  moveEarlier: string;
  moveLater: string;
  moveFirst: string;
  moveLast: string;
  /** The Move menu's item for another Tab. */
  moveTo: (tabName: string) => string;
  /** The _Copy to tab_ menu's item for another Tab. */
  copyTo: (tabName: string) => string;
  /** The Drag handles. */
  dragWidget: (widgetTitle: string) => string;
  /** A Tab's drag handle. */
  dragTab: (tabName: string) => string;
  /** What a screen reader hears of a move or a drag; positions start at 1. */
  placementMoved: (
    widgetTitle: string,
    position: number,
    count: number
  ) => string;
  /** A Tab moved along the tab bar. */
  tabMoved: (tabName: string, position: number, count: number) => string;
  /** A Placement moved to the end of another Tab. */
  placementMovedToTab: (widgetTitle: string, tabName: string) => string;
  /** A Placement copied to the end of another Tab. */
  placementCopied: (widgetTitle: string, tabName: string) => string;
  /** A Placement picked up by the keyboard. */
  placementPickedUp: (widgetTitle: string) => string;
  /** A Tab picked up by the keyboard. */
  tabPickedUp: (tabName: string) => string;
  /** A Placement put back with Escape. */
  placementPutBack: (widgetTitle: string) => string;
  /** A Tab put back with Escape. */
  tabPutBack: (tabName: string) => string;
  /** The Base Widgets' labels, where the Product registers none. */
  showTable: string;
  category: string;
  filterRows: string;
  noRowsMatch: string;
};

const HOW_TO_DRAG =
  "Move it with the arrow keys, drop it with Space, or put it back with Escape.";

/** The text each key falls back to when the Product gives none. */
export const ENGLISH: Messages = {
  dashboard: "Dashboard",
  loadingDashboard: "Loading your Dashboard…",
  dashboardLoadFailed: "Your Dashboard could not be loaded.",
  retry: "Retry",
  saving: "Saving…",
  saved: "All changes saved.",
  saveRetrying: "Could not save. Trying again…",
  saveConflict: "Not saved: choose which to keep.",
  retryNow: "Retry now",
  newerRelease:
    "This Dashboard was saved by a newer release, so it cannot be changed here.",
  tabs: "Tabs",
  addTab: "Add tab",
  newTabName: (count) => `Tab ${count}`,
  tabSettings: "Tab settings",
  tabName: "Tab name",
  tabNameBlank: "A Tab name cannot be only spaces.",
  rename: "Rename",
  deleteTab: "Delete tab",
  keepsOneTab: "A Dashboard keeps at least one Tab.",
  confirmDeleteTab: (tabName) => `Delete the Tab “${tabName}”?`,
  deleteTabWarning:
    "The Tab and every Widget on it are removed. This cannot be undone.",
  delete: "Delete",
  cancel: "Cancel",
  customize: "Customize",
  done: "Done",
  addWidgets: "Add widgets",
  noPlacements: "No widgets yet.",
  widgets: "Widgets",
  noWidgetsToAdd: "No widgets to add.",
  addTo: "Add to",
  add: "Add",
  conflict: "Your Dashboard changed somewhere else",
  savedElsewhere:
    "It was saved in another place while you were editing it here. Choose which to keep.",
  deletedElsewhere:
    "It was deleted in another place while you were editing it here. Keep yours to save it again.",
  tabDeletedElsewhere: (tabName) =>
    `The Tab “${tabName}” was deleted there. Keeping yours brings it back.`,
  tabAddedElsewhere: (tabName) =>
    `The Tab “${tabName}” was added there. Keeping yours removes it.`,
  updatedElsewhere: "Updated from another window or device.",
  useStored: "Use the saved Dashboard",
  keepMine: "Keep mine",
  loadingPlacement: "Loading…",
  placementFailed: "This widget could not load.",
  noData: "No data to show.",
  refresh: (widgetTitle) => `Refresh ${widgetTitle}`,
  remove: (widgetTitle) => `Remove ${widgetTitle}`,
  stale: "Could not refresh: this data may be out of date.",
  updated: (time) => `Updated ${time}`,
  move: "Move",
  moveTab: "Move tab",
  copyToTab: "Copy to tab",
  moveWidget: (widgetTitle) => `Move ${widgetTitle}`,
  moveTabNamed: (tabName) => `Move tab ${tabName}`,
  copyWidget: (widgetTitle) => `Copy to tab: ${widgetTitle}`,
  moveEarlier: "Move earlier",
  moveLater: "Move later",
  moveFirst: "Move first",
  moveLast: "Move last",
  moveTo: (tabName) => `Move to ${tabName}`,
  copyTo: (tabName) => `Copy to ${tabName}`,
  dragWidget: (widgetTitle) => `Drag ${widgetTitle}`,
  dragTab: (tabName) => `Drag tab ${tabName}`,
  placementMoved: (widgetTitle, position, count) =>
    `Moved ${widgetTitle} to position ${position} of ${count}.`,
  tabMoved: (tabName, position, count) =>
    `Moved the Tab ${tabName} to position ${position} of ${count}.`,
  placementMovedToTab: (widgetTitle, tabName) =>
    `Moved ${widgetTitle} to the Tab ${tabName}.`,
  placementCopied: (widgetTitle, tabName) =>
    `Copied ${widgetTitle} to the Tab ${tabName}.`,
  placementPickedUp: (widgetTitle) =>
    `Picked up ${widgetTitle}. ${HOW_TO_DRAG}`,
  tabPickedUp: (tabName) => `Picked up the Tab ${tabName}. ${HOW_TO_DRAG}`,
  placementPutBack: (widgetTitle) => `Put ${widgetTitle} back where it was.`,
  tabPutBack: (tabName) => `Put the Tab ${tabName} back where it was.`,
  showTable: "Show table",
  category: "Category",
  filterRows: "Filter rows",
  noRowsMatch: "No rows match the filter.",
};

/** The Product's text for each key it gives, and English for the rest. */
export function withFallback(messages: Partial<Messages> = {}): Messages {
  const given = Object.entries(messages).filter(
    ([, text]) => text !== undefined
  );
  return { ...ENGLISH, ...Object.fromEntries(given) };
}
