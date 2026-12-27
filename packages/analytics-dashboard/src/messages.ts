import { createContext, useContext } from "react";

/**
 * Every piece of the framework's own text, by key. A string is shown as it
 * is; a function is called with what the text names, so a translation puts
 * it where its language does. A Widget's title, description and labels are
 * the Product's, given at registration, and are not here.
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
  useStored: string;
  keepMine: string;
  loadingPlacement: string;
  placementFailed: string;
  noData: string;
  refresh: (widgetTitle: string) => string;
  remove: (widgetTitle: string) => string;
  stale: string;
  /** When a Placement last refreshed, given as a time in the `locale`. */
  updated: (time: string) => string;
};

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
  useStored: "Use the saved Dashboard",
  keepMine: "Keep mine",
  loadingPlacement: "Loading…",
  placementFailed: "This widget could not load.",
  noData: "No data to show.",
  refresh: (widgetTitle) => `Refresh ${widgetTitle}`,
  remove: (widgetTitle) => `Remove ${widgetTitle}`,
  stale: "Could not refresh: this data may be out of date.",
  updated: (time) => `Updated ${time}`,
};

/** The Product's text for each key it gives, and English for the rest. */
export function withFallback(messages: Partial<Messages> = {}): Messages {
  const given = Object.entries(messages).filter(
    ([, text]) => text !== undefined
  );
  return { ...ENGLISH, ...Object.fromEntries(given) };
}

/** The framework's text and the locale it formats times in. */
export type Language = {
  messages: Messages;
  formatTime: (time: number) => string;
};

/** A Language for a `locale`, or the runtime's default without one. */
export function language(
  messages: Partial<Messages> | undefined,
  locale: string | undefined
): Language {
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  return { messages: withFallback(messages), formatTime: time.format };
}

const LanguageContext = createContext<Language>(language(undefined, undefined));

export const LanguageProvider = LanguageContext.Provider;

/** The framework's text, as the Dashboard above was given it. */
export function useMessages(): Messages {
  return useContext(LanguageContext).messages;
}

/** Formats a time in the Dashboard's `locale`. */
export function useFormatTime(): (time: number) => string {
  return useContext(LanguageContext).formatTime;
}
