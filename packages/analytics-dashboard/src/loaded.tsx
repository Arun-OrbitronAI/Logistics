import { type RefObject, useRef, useState } from "react";
import { Catalog } from "./catalog";
import {
  activeTab,
  addPlacements,
  addTab,
  type DashboardDocument,
  newTabName,
  removePlacement,
  removeTab,
  renameTab,
  showTab,
  type Tab,
} from "./document";
import { Frame } from "./frame";
import { newId } from "./ids";
import { isFromNewerRelease } from "./read-document";
import type { DashboardSession } from "./session";
import { TabBar, TabSettings } from "./tab-bar";
import type { RegisteredWidget } from "./widget";

/** Adds a Tab and shows it. */
function addTabAndShow(document: DashboardDocument): DashboardDocument {
  const id = newId();
  return showTab(addTab(document, { id, name: newTabName(document) }), id);
}

/** Appends a new Placement of each Widget, at its default size, to a Tab. */
const addWidgets =
  (tabId: string, widgets: readonly RegisteredWidget[]) =>
  (document: DashboardDocument): DashboardDocument =>
    addPlacements(
      document,
      tabId,
      widgets.map((widget) => ({
        id: newId(),
        widgetId: widget.id,
        size: widget.defaultSize,
      }))
    );

type Change = (document: DashboardDocument) => DashboardDocument;

/**
 * What the User does to the Dashboard from the Tab they are shown. An edit is
 * made with that Tab active, so it lands where they are looking when the
 * Product chose the Tab. The Product is told each time the Tab to show
 * changes.
 */
function shownTabActions(
  session: DashboardSession,
  shownId: string,
  onActiveTabChange: ((tabId: string) => void) | undefined
) {
  const tell = (tabId: string) => {
    if (tabId !== shownId) onActiveTabChange?.(tabId);
  };
  return {
    edit(change: Change) {
      let next = shownId;
      session.edit((current) => {
        const shown = showTab(current, shownId);
        const changed = change(shown);
        if (changed === shown) return current;
        next = changed.activeTabId;
        return changed;
      });
      tell(next);
    },
    show(tabId: string) {
      session.show(tabId);
      tell(tabId);
    },
  };
}

type Actions = ReturnType<typeof shownTabActions>;

function Placements({
  session,
  actions,
  tab,
  editing,
  registry,
}: {
  session: DashboardSession;
  actions: Actions;
  tab: Tab;
  editing: boolean;
  registry: Map<string, RegisteredWidget>;
}) {
  const placements = tab.placements.flatMap((placement) => {
    const widget = registry.get(placement.widgetId);
    return widget ? [{ placement, widget }] : [];
  });
  if (placements.length === 0) {
    return (
      <div className="ad:rounded-ad ad:border ad:border-dashed ad:border-ad-border ad:p-8 ad:text-center">
        <p className="ad:text-sm ad:text-ad-muted-foreground">
          No widgets yet.
        </p>
      </div>
    );
  }
  return (
    <div className="ad-layout-container">
      <div className="ad-layout">
        {placements.map(({ placement, widget }) => (
          <Frame
            key={placement.id}
            store={session.store}
            placement={placement}
            widget={widget}
            onRemove={
              editing
                ? () =>
                    actions.edit((document) =>
                      removePlacement(document, placement.id)
                    )
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}

/** *Customize* or *Done*, and in Edit mode *Add widgets*. */
function EditButtons({
  editing,
  addWidgetsButton,
  onAddWidgets,
  onToggle,
}: {
  editing: boolean;
  addWidgetsButton: RefObject<HTMLButtonElement | null>;
  onAddWidgets: () => void;
  onToggle: () => void;
}) {
  return (
    <div className="ad:flex ad:gap-2">
      {editing && (
        <button
          ref={addWidgetsButton}
          type="button"
          onClick={onAddWidgets}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          Add widgets
        </button>
      )}
      <button
        type="button"
        onClick={onToggle}
        className="ad:rounded-ad ad:bg-ad-primary ad:px-3 ad:py-1 ad:text-sm ad:text-ad-primary-foreground ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {editing ? "Done" : "Customize"}
      </button>
    </div>
  );
}

/** Whether Edit mode and the Catalog are open, and the button focus returns to. */
function useEditMode() {
  const [editing, setEditing] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const addWidgetsButton = useRef<HTMLButtonElement>(null);
  return {
    editing,
    toggle: () => setEditing(!editing),
    catalogOpen,
    openCatalog: () => setCatalogOpen(true),
    closeCatalog: () => {
      setCatalogOpen(false);
      // Stryker disable next-line OptionalChaining: the Catalog opens only from the button
      addWidgetsButton.current?.focus();
    },
    addWidgetsButton,
  };
}

/**
 * The tab bar, and the buttons that enter, leave and use Edit mode. A
 * read-only document has no Edit mode.
 */
function Toolbar({
  actions,
  document,
  tab,
  mode,
}: {
  actions: Actions;
  document: DashboardDocument;
  tab: Tab;
  mode: ReturnType<typeof useEditMode>;
}) {
  return (
    <div className="ad:mb-4 ad:flex ad:flex-wrap ad:items-center ad:justify-between ad:gap-2">
      <TabBar
        tabs={document.tabs}
        shownId={tab.id}
        editing={mode.editing}
        onShow={actions.show}
        onAdd={() => actions.edit(addTabAndShow)}
      />
      {!isFromNewerRelease(document) && (
        <EditButtons
          editing={mode.editing}
          addWidgetsButton={mode.addWidgetsButton}
          onAddWidgets={mode.openCatalog}
          onToggle={mode.toggle}
        />
      )}
    </div>
  );
}

/** Edit mode's rename and delete, for the shown Tab. */
function ShownTabSettings({
  actions,
  document,
  tab,
}: {
  actions: Actions;
  document: DashboardDocument;
  tab: Tab;
}) {
  const { edit } = actions;
  return (
    <TabSettings
      key={tab.id}
      tab={tab}
      canDelete={document.tabs.length > 1}
      onRename={(name) => edit((current) => renameTab(current, tab.id, name))}
      onDelete={() => edit((current) => removeTab(current, tab.id))}
    />
  );
}

/**
 * A loaded Dashboard: its tab bar and its shown Tab. *Customize* enters Edit
 * mode, where the User adds Widgets from the Catalog, removes Placements, and
 * adds, renames and deletes Tabs; *Done* leaves it. Each edit goes through
 * the session, which saves it. Choosing a Tab is not an edit (ADR 0009).
 */
export function LoadedDashboard({
  session,
  document,
  activeTabId,
  onActiveTabChange,
  registry,
}: {
  session: DashboardSession;
  document: DashboardDocument;
  activeTabId: string | undefined;
  onActiveTabChange: ((tabId: string) => void) | undefined;
  registry: Map<string, RegisteredWidget>;
}) {
  const mode = useEditMode();
  const tab = activeTab(
    activeTabId === undefined ? document : { ...document, activeTabId }
  );
  const actions = shownTabActions(session, tab.id, onActiveTabChange);
  return (
    <>
      <Toolbar actions={actions} document={document} tab={tab} mode={mode} />
      {mode.editing && (
        <ShownTabSettings actions={actions} document={document} tab={tab} />
      )}
      <h2 className="ad:mb-4 ad:text-lg ad:font-semibold">{tab.name}</h2>
      <Placements
        session={session}
        actions={actions}
        tab={tab}
        editing={mode.editing}
        registry={registry}
      />
      {mode.catalogOpen && (
        <Catalog
          widgets={[...registry.values()]}
          tabs={document.tabs}
          initialTabId={tab.id}
          onAdd={(tabId, widgets) => {
            actions.edit(addWidgets(tabId, widgets));
            mode.closeCatalog();
          }}
          onClose={mode.closeCatalog}
        />
      )}
    </>
  );
}
