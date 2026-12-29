import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import type { SaveStatus } from "./autosave";
import { ConflictDialog } from "./conflict-dialog";
import { LoadedDashboard } from "./loaded";
import { language, LanguageProvider, useMessages } from "./language";
import type { Messages } from "./messages";
import type { PersistenceAdapter } from "./persistence";
import { isFromNewerRelease } from "./read-document";
import { DashboardSession, type LoadTemplates } from "./session";
import type { DashboardStore } from "./store";
import {
  permittedWidgets,
  type RegisteredWidget,
  registerWidgets,
  type Widget,
} from "./widget";

/** What a Product passes to `Dashboard`. */
export type DashboardProps = {
  /** Every Widget the Product registers, each made by `defineWidget`. */
  widgets: readonly Widget[];
  /**
   * Where the User's Dashboard document is loaded from and saved to (ADR
   * 0008). Read once, when the Dashboard mounts.
   */
  adapter: PersistenceAdapter;
  /**
   * Whether the User may see a Widget, by its ID (ADR 0009). The Product
   * decides, from the User's Roles; the framework never sees them. Asked on
   * every render, so a new answer shows at once: the Catalog lists only the
   * Widgets it permits, and a Placement of any other is hidden, its gap
   * closed, but kept in the Dashboard document for when access returns.
   */
  canAccessWidget: (widgetId: string) => boolean;
  /**
   * The User's Templates, already resolved from their Roles, in order (ADR
   * 0009). Read once, with the document. Each becomes a Template Tab, which
   * follows its Template until the User edits it: rebuilt when the
   * Template's `revision` changes, removed when it leaves the list. A new
   * Template is appended as a Tab unless the User deleted its Tab before.
   * Without it, a first Dashboard is one empty Tab.
   */
  loadTemplates?: LoadTemplates;
  /**
   * The Tab to show, in place of the document's active Tab. A Tab not shown
   * unmounts, and keeps its last data for when it is shown again. With it,
   * the Product decides the Tab: pass `onActiveTabChange` too, and answer it
   * with the new `activeTabId`, or the tab bar cannot change the Tab.
   */
  activeTabId?: string;
  /**
   * Called with a Tab's id when the User's action asks for that Tab to be
   * shown: choosing it on the tab bar, adding it, or deleting the Tab shown
   * before it.
   */
  onActiveTabChange?: (tabId: string) => void;
  /**
   * The framework's own text, by key: a string, or a function of what the
   * text names. A key not given is in English.
   */
  messages?: Partial<Messages>;
  /**
   * The BCP 47 language tag the framework's text is in, and that its times
   * and the Base Widgets' numbers are formatted for (ADR 0020). Without it,
   * the page's language and the runtime's format.
   */
  locale?: string;
};

function saveStatusText(status: SaveStatus, messages: Messages): string {
  const text: Record<SaveStatus, string> = {
    idle: "",
    saving: messages.saving,
    saved: messages.saved,
    retrying: messages.saveRetrying,
    conflict: messages.saveConflict,
  };
  return text[status];
}

/** What the Dashboard shows: loading, failed to load, or its Tab. */
function Body({
  session,
  activeTabId,
  onActiveTabChange,
  registry,
}: {
  session: DashboardSession;
  activeTabId: string | undefined;
  onActiveTabChange: ((tabId: string) => void) | undefined;
  registry: Map<string, RegisteredWidget>;
}) {
  const { store } = session;
  const messages = useMessages();
  const document = useStore(store, (state) => state.document);
  const loadFailed = useStore(store, (state) => state.loadFailed);
  if (document) {
    return (
      <LoadedDashboard
        session={session}
        document={document}
        activeTabId={activeTabId}
        onActiveTabChange={onActiveTabChange}
        registry={registry}
      />
    );
  }
  if (loadFailed) {
    return (
      <div className="ad:flex ad:flex-col ad:items-start ad:gap-2">
        <p className="ad:text-sm">{messages.dashboardLoadFailed}</p>
        <button
          type="button"
          onClick={session.start}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          {messages.retry}
        </button>
      </div>
    );
  }
  return (
    <p className="ad:text-sm ad:text-ad-muted-foreground">
      {messages.loadingDashboard}
    </p>
  );
}

/** Says so when a newer release saved the document (ADR 0008). */
function NewerReleaseNotice({ store }: { store: DashboardStore }) {
  const messages = useMessages();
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
      {messages.newerRelease}
    </p>
  );
}

/**
 * Says so when the Dashboard shown was replaced by one saved elsewhere, until
 * its User's next change.
 */
function UpdatedNotice({ store }: { store: DashboardStore }) {
  const messages = useMessages();
  const updated = useStore(store, (state) => state.updatedElsewhere);
  if (!updated) return null;
  return (
    <output className="ad:block ad:mb-4 ad:text-sm ad:text-ad-muted-foreground">
      {messages.updatedElsewhere}
    </output>
  );
}

/** How saving stands, and *Retry now* while a save is being retried. */
function SaveStatusLine({ session }: { session: DashboardSession }) {
  const messages = useMessages();
  const saveStatus = useStore(session.store, (state) => state.saveStatus);
  return (
    <div className="ad:mt-2 ad:flex ad:items-center ad:gap-2">
      <output className="ad:block ad:text-xs ad:text-ad-muted-foreground">
        {saveStatusText(saveStatus, messages)}
      </output>
      {saveStatus === "retrying" && (
        <button
          type="button"
          onClick={session.retry}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-2 ad:text-xs ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          {messages.retryNow}
        </button>
      )}
    </div>
  );
}

/** The Dashboard a session holds, with how saving stands. */
function DashboardSection({
  widgets,
  canAccessWidget,
  session,
  activeTabId,
  onActiveTabChange,
  locale,
}: Omit<DashboardProps, "adapter" | "loadTemplates" | "messages"> & {
  session: DashboardSession;
}) {
  const messages = useMessages();
  const registered = useMemo(() => registerWidgets(widgets), [widgets]);
  const registry = permittedWidgets(registered, canAccessWidget);
  const conflict = useStore(session.store, (state) => state.conflict);
  return (
    <section lang={locale} aria-label={messages.dashboard} className="ad-root">
      <NewerReleaseNotice store={session.store} />
      <UpdatedNotice store={session.store} />
      <Body
        session={session}
        activeTabId={activeTabId}
        onActiveTabChange={onActiveTabChange}
        registry={registry}
      />
      <SaveStatusLine session={session} />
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

/** The Dashboard a session holds, in the Product's language. */
export function DashboardView({
  messages,
  locale,
  ...shown
}: Omit<DashboardProps, "adapter" | "loadTemplates"> & {
  session: DashboardSession;
}) {
  const productLanguage = useMemo(
    () => language(messages, locale),
    [messages, locale]
  );
  return (
    <LanguageProvider value={productLanguage}>
      <DashboardSection {...shown} locale={locale} />
    </LanguageProvider>
  );
}

/**
 * A User's Dashboard: loaded through `adapter`, saved back through it after
 * each edit, with the shown Tab's Placements each in a Frame that loads its
 * own data. Throws on a bad `widgets` list.
 */
export function Dashboard({
  adapter,
  loadTemplates,
  ...shown
}: DashboardProps) {
  const [session] = useState(
    () => new DashboardSession(adapter, loadTemplates)
  );
  // Stryker disable next-line ArrayDeclaration: the session never changes
  useEffect(() => session.mount(), [session]);
  return <DashboardView {...shown} session={session} />;
}
