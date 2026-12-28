/**
 * The Dashboard document (ADR 0008): one User's whole Dashboard as a single
 * versioned value, and every change to it as a pure function. The store and
 * the interface call these; nothing else edits a document.
 */

import { ENGLISH } from "./messages";

/** The shape this release writes. Any change to it is a breaking change. */
export const SCHEMA_VERSION = 1;

/** How many Layout columns and rows a Placement spans. */
export type PlacementSize = { columns: 1 | 2 | 3 | 4; rows: 1 | 2 };

/** One Widget on one Tab. */
export type Placement = { id: string; widgetId: string; size: PlacementSize };

/**
 * A named page of Placements. `templateId` links a Tab built from a Template,
 * and `templateRevision` is the Template revision it was built from
 * (GLOSSARY.md); `edited` says its User has changed it, so it no longer follows that
 * Template (ADR 0009).
 */
export type Tab = {
  id: string;
  name: string;
  placements: Placement[];
  templateId: string | null;
  templateRevision?: string;
  edited: boolean;
};

/**
 * One User's Dashboard: its Tabs, in order, and the one shown.
 * `settledTemplateIds` names the Templates whose Tab the User deleted, so
 * they never come back as a new Tab (ADR 0009).
 */
export type DashboardDocument = {
  schemaVersion: typeof SCHEMA_VERSION;
  tabs: Tab[];
  activeTabId: string;
  settledTemplateIds?: string[];
};

/** Where `movePlacement` puts a Placement: a Tab and an index in it. */
export type PlacementMove = {
  placementId: string;
  toTabId: string;
  toIndex: number;
};

/** What names a new Tab. */
export type NewTab = Pick<Tab, "id" | "name">;

function emptyTab(tab: NewTab, edited: boolean): Tab {
  return { ...tab, placements: [], templateId: null, edited };
}

/** A new, empty Dashboard with one Tab, which is shown. */
export function createDocument(tab: NewTab): DashboardDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    tabs: [emptyTab(tab, false)],
    activeTabId: tab.id,
  };
}

/** The Tab shown: the active one, or the first if none matches. */
export function activeTab(document: DashboardDocument): Tab {
  return (
    document.tabs.find((tab) => tab.id === document.activeTabId) ??
    document.tabs[0]
  );
}

function editTab(
  document: DashboardDocument,
  tabId: string,
  change: (placements: Placement[]) => Placement[]
): DashboardDocument {
  return {
    ...document,
    tabs: document.tabs.map((tab) =>
      tab.id === tabId
        ? { ...tab, placements: change(tab.placements), edited: true }
        : tab
    ),
  };
}

function findPlacement(document: DashboardDocument, placementId: string) {
  for (const tab of document.tabs) {
    const placement = tab.placements.find(({ id }) => id === placementId);
    if (placement) return { tab, placement };
  }
  return null;
}

/** Appends Placements to the end of a Tab's Layout. */
export function addPlacements(
  document: DashboardDocument,
  tabId: string,
  placements: Placement[]
): DashboardDocument {
  return editTab(document, tabId, (current) => [...current, ...placements]);
}

/** Removes a Placement from whichever Tab holds it. */
export function removePlacement(
  document: DashboardDocument,
  placementId: string
): DashboardDocument {
  const found = findPlacement(document, placementId);
  if (!found) return document;
  return editTab(document, found.tab.id, (placements) =>
    placements.filter(({ id }) => id !== placementId)
  );
}

/**
 * Moves a Placement to an index on a Tab, the same one or another. The index
 * is clamped to the Tab's Layout; an unknown Placement or Tab changes nothing.
 */
export function movePlacement(
  document: DashboardDocument,
  move: PlacementMove
): DashboardDocument {
  const found = findPlacement(document, move.placementId);
  if (!found || !document.tabs.some((tab) => tab.id === move.toTabId)) {
    return document;
  }
  const without = removePlacement(document, move.placementId);
  return editTab(without, move.toTabId, (placements) => {
    const index = Math.min(Math.max(move.toIndex, 0), placements.length);
    return [
      ...placements.slice(0, index),
      found.placement,
      ...placements.slice(index),
    ];
  });
}

/**
 * Copies a Placement to the end of a Tab, as a new Placement with `copyId`.
 * An unknown Placement or Tab changes nothing.
 */
export function copyPlacement(
  document: DashboardDocument,
  copy: { placementId: string; toTabId: string; copyId: string }
): DashboardDocument {
  const found = findPlacement(document, copy.placementId);
  if (!found || !document.tabs.some((tab) => tab.id === copy.toTabId)) {
    return document;
  }
  return addPlacements(document, copy.toTabId, [
    { ...found.placement, id: copy.copyId },
  ]);
}

/**
 * Moves a Tab to an index in the tab bar. The index is clamped; an unknown
 * Tab, or one already there, changes nothing. No Tab is marked edited: the
 * order of Tabs is the Dashboard's, not a Tab's (ADR 0009).
 */
export function moveTab(
  document: DashboardDocument,
  tabId: string,
  toIndex: number
): DashboardDocument {
  const from = document.tabs.findIndex(({ id }) => id === tabId);
  if (from < 0) return document;
  const rest = document.tabs.filter(({ id }) => id !== tabId);
  const index = Math.min(Math.max(toIndex, 0), rest.length);
  if (index === from) return document;
  return {
    ...document,
    tabs: [...rest.slice(0, index), document.tabs[from], ...rest.slice(index)],
  };
}

/** Appends a new, empty Tab. */
export function addTab(
  document: DashboardDocument,
  tab: NewTab
): DashboardDocument {
  return { ...document, tabs: [...document.tabs, emptyTab(tab, true)] };
}

/**
 * Removes a Tab and its Placements. The last Tab stays: a Dashboard always
 * has one. Removing the shown Tab shows the one that took its place.
 * Removing a Tab built from a Template settles that Template (ADR 0009).
 */
export function removeTab(
  document: DashboardDocument,
  tabId: string
): DashboardDocument {
  const index = document.tabs.findIndex((tab) => tab.id === tabId);
  if (index < 0 || document.tabs.length === 1) return document;
  const tabs = document.tabs.filter(({ id }) => id !== tabId);
  const activeTabId =
    document.activeTabId === tabId
      ? tabs[Math.min(index, tabs.length - 1)].id
      : document.activeTabId;
  const { templateId } = document.tabs[index];
  if (templateId === null) return { ...document, tabs, activeTabId };
  const settled = new Set(document.settledTemplateIds).add(templateId);
  return { ...document, tabs, activeTabId, settledTemplateIds: [...settled] };
}

/** A Tab's name as it is kept: without the spaces around it. */
export function normalizeTabName(name: string): string {
  return name.trim();
}

/**
 * Renames a Tab, and marks it edited (ADR 0009). The name is trimmed; a
 * blank one, or the name it has, changes nothing.
 */
export function renameTab(
  document: DashboardDocument,
  tabId: string,
  name: string
): DashboardDocument {
  const trimmed = normalizeTabName(name);
  const tab = document.tabs.find(({ id }) => id === tabId);
  if (!tab || trimmed === "" || trimmed === tab.name) return document;
  return {
    ...document,
    tabs: document.tabs.map((each) =>
      each === tab ? { ...tab, name: trimmed, edited: true } : each
    ),
  };
}

/** Shows a Tab. An unknown Tab, or the one shown, changes nothing. */
export function showTab(
  document: DashboardDocument,
  tabId: string
): DashboardDocument {
  if (
    document.activeTabId === tabId ||
    !document.tabs.some(({ id }) => id === tabId)
  ) {
    return document;
  }
  return { ...document, activeTabId: tabId };
}

/**
 * A name for a new Tab: `nameFor` the first number from the Tab count up whose
 * name no Tab has. A `nameFor` that gives some numbers the same name may find
 * none free; the new Tab then shares the first number's name.
 */
export function newTabName(
  document: DashboardDocument,
  nameFor: (count: number) => string = ENGLISH.newTabName
): string {
  const names = new Set(document.tabs.map((tab) => tab.name));
  const first = document.tabs.length + 1;
  // One more number than there are Tabs: one of them is free unless two share a name.
  for (let count = first; count <= first + document.tabs.length; count += 1) {
    if (!names.has(nameFor(count))) return nameFor(count);
  }
  return nameFor(first);
}
