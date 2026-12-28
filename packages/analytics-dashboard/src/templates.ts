import {
  type DashboardDocument,
  type Placement,
  SCHEMA_VERSION,
  type Tab,
} from "./document";

/**
 * A starting Tab the Product offers the User, already resolved from their
 * Roles (ADR 0009). `revision` is its Template revision (GLOSSARY.md), which
 * the Product changes with the Template: every Tab built from the older one
 * that its User has not edited is then rebuilt. It is not a document's
 * Revision.
 */
export type Template = {
  /** Permanent: names the Template across its revisions. */
  id: string;
  /** Changes whenever the Product changes the Template. */
  revision: string;
  /** The name its Tab gets. */
  name: string;
  /** Its Placements, in order, each a Widget ID and a size. */
  placements: readonly Omit<Placement, "id">[];
};

/** The Tab shown when no other is left: empty, unedited. */
const FALLBACK_TAB: Tab = {
  id: "overview",
  name: "Overview",
  placements: [],
  templateId: null,
  edited: false,
};

/**
 * A Template Tab built from `template`. Its IDs come from the Template's, so
 * the same Template builds the same Tab on every load.
 */
function templateTab(template: Template, id = `template:${template.id}`): Tab {
  return {
    id,
    name: template.name,
    placements: template.placements.map(({ widgetId, size }, index) => ({
      id: `${id}:${index}`,
      widgetId,
      size: { ...size },
    })),
    templateId: template.id,
    templateRevision: template.revision,
    edited: false,
  };
}

/** Whether a Tab still follows its Template: linked and never edited. */
function follows(tab: Tab): tab is Tab & { templateId: string } {
  return tab.templateId !== null && !tab.edited;
}

/**
 * Brings a Dashboard document up to the User's current Templates (ADR 0009).
 * A Template Tab the User has not edited is rebuilt in place when its
 * Template's revision changes, and removed when its Template is no longer in
 * the list. A Template with no Tab is appended, unless the User settled it by
 * deleting its Tab. Edited Tabs, and Tabs of the User's own, stay as they
 * are. When no Tab is left, an empty one is shown.
 */
export function mergeTemplates(
  document: DashboardDocument,
  templates: readonly Template[]
): DashboardDocument {
  const byId = new Map<string, Template>();
  for (const template of templates) {
    if (!byId.has(template.id)) byId.set(template.id, template);
  }
  const kept = document.tabs.flatMap((tab) => {
    if (!follows(tab)) return [tab];
    const template = byId.get(tab.templateId);
    if (!template) return [];
    return template.revision === tab.templateRevision
      ? [tab]
      : [templateTab(template, tab.id)];
  });
  const hasTabOrSettled = new Set<string | null>([
    // Stryker disable next-line ArrayDeclaration: no Template is settled without the list
    ...(document.settledTemplateIds ?? []),
    ...document.tabs.map(({ templateId }) => templateId),
  ]);
  const added = [...byId.values()]
    .filter(({ id }) => !hasTabOrSettled.has(id))
    .map((template) => templateTab(template));
  const tabs = [...kept, ...added];
  if (tabs.length === 0) tabs.push(FALLBACK_TAB);
  const activeTabId = tabs.some(({ id }) => id === document.activeTabId)
    ? document.activeTabId
    : tabs[0].id;
  return { ...document, tabs, activeTabId };
}

/**
 * A first-time User's Dashboard: one Template Tab per Template, in order, the
 * first shown; or one empty Tab without any Templates.
 */
export function documentFromTemplates(
  templates: readonly Template[]
): DashboardDocument {
  return mergeTemplates(
    // Stryker disable next-line ArrayDeclaration,StringLiteral: no Tab of a non-Tab or of another id is kept
    { schemaVersion: SCHEMA_VERSION, tabs: [], activeTabId: "" },
    templates
  );
}
