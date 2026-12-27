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
import { useMessages } from "./language";
import { isFromNewerRelease } from "./read-document";
import type { DashboardSession } from "./session";
import type { DashboardStore } from "./store";
import { TabBar, TabSettings } from "./tab-bar";
import type { RegisteredWidget } from "./widget";

/** Adds a Tab, named by `nameFor`, and shows it. */
const addTabAndShow =
  (nameFor: (count: number) => string) =>
  (document: DashboardDocument): DashboardDocument => {
    const id = newId();
    return showTab(
      addTab(document, { id, name: newTabName(document, nameFor) }),
      id
    );
  };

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
 * made with that Tab active (ADR 0009). The Product is told each time the Tab
 * to show changes. A removal takes away the control that had focus, so focus
 * goes to the shown Tab's heading, which stays.
 */
function shownTabActions({
  session,
  shownId,
  onActiveTabChange,
  heading,
}: {
  session: DashboardSession;
  shownId: string;
  onActiveTabChange: ((tabId: string) => void) | undefined;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const askToShow = (tabId: string) => {
    if (tabId !== shownId) onActiveTabChange?.(tabId);
  };
  const actions = {
    edit(change: Change) {
      let next = shownId;
      session.edit((current) => {
        const shown = showTab(current, shownId);
        const changed = change(shown);
        if (changed === shown) return current;
        next = changed.activeTabId;
        return changed;
      });
      askToShow(next);
    },
    show(tabId: string) {
      session.show(tabId);
      askToShow(tabId);
    },
    remove(change: Change) {
      actions.edit(change);
      // Stryker disable next-line OptionalChaining: the heading is mounted before any control is
      heading.current?.focus();
    },
  };
  return actions;
}

type Actions = ReturnType<typeof shownTabActions>;

/**
 * The shown Tab's Placements the User may see, in order, each with its Widget.
 * `registry` holds only the Widgets the Product permits, so a revoked
 * Placement is left out and the Layout closes its gap, but it stays in the
 * Tab for when access returns (ADR 0009).
 */
function shownPlacements(tab: Tab, registry: Map<string, RegisteredWidget>) {
  return tab.placements.flatMap((placement) => {
    const widget = registry.get(placement.widgetId);
    return widget ? [{ placement, widget }] : [];
  });
}

function Placements({
  store,
  actions,
  tab,
  editing,
  registry,
}: {
  store: DashboardStore;
  actions: Actions;
  tab: Tab;
  editing: boolean;
  registry: Map<string, RegisteredWidget>;
}) {
  const messages = useMessages();
  const placements = shownPlacements(tab, registry);
  if (placements.length === 0) {
    return (
      <div className="ad:rounded-ad ad:border ad:border-dashed ad:border-ad-border ad:p-8 ad:text-center">
        <p className="ad:text-sm ad:text-ad-muted-foreground">
          {messages.noPlacements}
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
            store={store}
            placement={placement}
            widget={widget}
            onRemove={
              editing
                ? () =>
                    actions.remove((document) =>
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
  const messages = useMessages();
  return (
    <div className="ad:flex ad:gap-2">
      {editing && (
        <button
          ref={addWidgetsButton}
          type="button"
          onClick={onAddWidgets}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          {messages.addWidgets}
        </button>
      )}
      <button
        type="button"
        onClick={onToggle}
        className="ad:rounded-ad ad:bg-ad-primary ad:px-3 ad:py-1 ad:text-sm ad:text-ad-primary-foreground ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
      >
        {editing ? messages.done : messages.customize}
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
  const messages = useMessages();
  return (
    <div className="ad:mb-4 ad:flex ad:flex-wrap ad:items-center ad:justify-between ad:gap-2">
      <TabBar
        tabs={document.tabs}
        shownId={tab.id}
        editing={mode.editing}
        onShow={actions.show}
        onAdd={() => actions.edit(addTabAndShow(messages.newTabName))}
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
  const { edit, remove } = actions;
  return (
    <TabSettings
      key={tab.id}
      tab={tab}
      canDelete={document.tabs.length > 1}
      onRename={(name) => edit((current) => renameTab(current, tab.id, name))}
      onDelete={() => remove((current) => removeTab(current, tab.id))}
    />
  );
}

/** The Catalog, opened from the shown Tab, which *Add to* starts at. */
function ShownCatalog({
  actions,
  document,
  tab,
  mode,
  registry,
}: {
  actions: Actions;
  document: DashboardDocument;
  tab: Tab;
  mode: ReturnType<typeof useEditMode>;
  registry: Map<string, RegisteredWidget>;
}) {
  return (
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
  );
}

/** The shown Tab's name. It takes focus after a removal: see `remove`. */
function TabHeading({
  heading,
  name,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  name: string;
}) {
  return (
    <h2
      ref={heading}
      tabIndex={-1}
      className="ad:mb-4 ad:text-lg ad:font-semibold ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
    >
      {name}
    </h2>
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
  const heading = useRef<HTMLHeadingElement>(null);
  const actions = shownTabActions({
    session,
    shownId: tab.id,
    onActiveTabChange,
    heading,
  });
  return (
    <>
      <Toolbar actions={actions} document={document} tab={tab} mode={mode} />
      {mode.editing && (
        <ShownTabSettings actions={actions} document={document} tab={tab} />
      )}
      <TabHeading heading={heading} name={tab.name} />
      <Placements
        store={session.store}
        actions={actions}
        tab={tab}
        editing={mode.editing}
        registry={registry}
      />
      {mode.catalogOpen && (
        <ShownCatalog
          actions={actions}
          document={document}
          tab={tab}
          mode={mode}
          registry={registry}
        />
      )}
    </>
  );
}
