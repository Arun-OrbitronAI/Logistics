import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import type { SaveStatus } from "./autosave";
import { ConflictDialog } from "./conflict-dialog";
import { activeTab, type DashboardDocument } from "./document";
import { Frame } from "./frame";
import type { PersistenceAdapter } from "./persistence";
import { isFromNewerRelease } from "./read-document";
import { DashboardSession } from "./session";
import type { DashboardStore } from "./store";
import { type RegisteredWidget, registerWidgets, type Widget } from "./widget";

export type DashboardProps = {
  /** Every Widget the Product registers, each made by `defineWidget`. */
  widgets: readonly Widget[];
  /**
   * Where the User's Dashboard document is loaded from and saved to (ADR
   * 0008). Read once, when the Dashboard mounts.
   */
  adapter: PersistenceAdapter;
  /**
   * The Tab to show, in place of the document's active Tab. A Tab not shown
   * unmounts, and keeps its last data for when it is shown again.
   */
  activeTabId?: string;
};

const SAVE_STATUS: Record<SaveStatus, string> = {
  idle: "",
  saving: "Saving…",
  saved: "All changes saved.",
  retrying: "Could not save. Trying again…",
  conflict: "Not saved: choose which to keep.",
};

function Placements({
  store,
  document,
  activeTabId,
  registry,
}: {
  store: DashboardStore;
  document: DashboardDocument;
  activeTabId: string | undefined;
  registry: Map<string, RegisteredWidget>;
}) {
  const tab = activeTab(
    activeTabId === undefined ? document : { ...document, activeTabId }
  );
  const placements = tab.placements.flatMap((placement) => {
    const widget = registry.get(placement.widgetId);
    return widget ? [{ placement, widget }] : [];
  });
  return (
    <>
      <h2 className="ad:mb-4 ad:text-lg ad:font-semibold">{tab.name}</h2>
      {placements.length === 0 ? (
        <div className="ad:rounded-ad ad:border ad:border-dashed ad:border-ad-border ad:p-8 ad:text-center">
          <p className="ad:text-sm ad:text-ad-muted-foreground">
            No widgets yet.
          </p>
        </div>
      ) : (
        <div className="ad-layout-container">
          <div className="ad-layout">
            {placements.map(({ placement, widget }) => (
              <Frame
                key={placement.id}
                store={store}
                placement={placement}
                widget={widget}
              />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** What the Dashboard shows: loading, failed to load, or its Tab. */
function Body({
  session,
  activeTabId,
  registry,
}: {
  session: DashboardSession;
  activeTabId: string | undefined;
  registry: Map<string, RegisteredWidget>;
}) {
  const { store } = session;
  const document = useStore(store, (state) => state.document);
  const loadFailed = useStore(store, (state) => state.loadFailed);
  if (document) {
    return (
      <Placements
        store={store}
        document={document}
        activeTabId={activeTabId}
        registry={registry}
      />
    );
  }
  if (loadFailed) {
    return (
      <div className="ad:flex ad:flex-col ad:items-start ad:gap-2">
        <p className="ad:text-sm">Your Dashboard could not be loaded.</p>
        <button
          type="button"
          onClick={session.start}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          Retry
        </button>
      </div>
    );
  }
  return (
    <p className="ad:text-sm ad:text-ad-muted-foreground">
      Loading your Dashboard…
    </p>
  );
}

/** Says so when a newer release saved the document (ADR 0008). */
function NewerReleaseNotice({ store }: { store: DashboardStore }) {
  const fromNewerRelease = useStore(
    store,
    (state) => state.document !== null && isFromNewerRelease(state.document)
  );
  if (!fromNewerRelease) return null;
  return (
    <p
      role="note"
      className="ad:mb-4 ad:rounded-ad ad:border ad:border-ad-border ad:bg-ad-muted ad:px-3 ad:py-2 ad:text-sm"
    >
      This Dashboard was saved by a newer release, so it cannot be changed here.
    </p>
  );
}

/** The Dashboard a session holds, with how saving stands. */
export function DashboardView({
  widgets,
  session,
  activeTabId,
}: {
  widgets: readonly Widget[];
  session: DashboardSession;
  activeTabId?: string;
}) {
  const registry = useMemo(() => registerWidgets(widgets), [widgets]);
  const saveStatus = useStore(session.store, (state) => state.saveStatus);
  const conflict = useStore(session.store, (state) => state.conflict);
  return (
    <section aria-label="Dashboard" className="ad-root">
      <NewerReleaseNotice store={session.store} />
      <Body session={session} activeTabId={activeTabId} registry={registry} />
      <div className="ad:mt-2 ad:flex ad:items-center ad:gap-2">
        <output className="ad:block ad:text-xs ad:text-ad-muted-foreground">
          {SAVE_STATUS[saveStatus]}
        </output>
        {saveStatus === "retrying" && (
          <button
            type="button"
            onClick={session.retry}
            className="ad:rounded-ad ad:border ad:border-ad-input ad:px-2 ad:text-xs ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
          >
            Retry now
          </button>
        )}
      </div>
      {conflict && (
        <ConflictDialog
          conflict={conflict}
          onUseStored={session.useStored}
          onKeepMine={session.keepMine}
        />
      )}
    </section>
  );
}

/**
 * A User's Dashboard: loaded through `adapter`, saved back through it after
 * each edit, with the shown Tab's Placements each in a Frame that loads its
 * own data. Throws on a bad `widgets` list.
 */
export function Dashboard({ widgets, adapter, activeTabId }: DashboardProps) {
  const [session] = useState(() => new DashboardSession(adapter));
  // Stryker disable next-line ArrayDeclaration: the session never changes
  useEffect(() => session.mount(), [session]);
  return (
    <DashboardView
      widgets={widgets}
      session={session}
      activeTabId={activeTabId}
    />
  );
}
