import { Autosave } from "./autosave";
import { type DashboardDocument, showTab } from "./document";
import type { PersistenceAdapter, StoredDocument } from "./persistence";
import {
  isFromNewerRelease,
  readDocument,
  readNewerDocument,
} from "./read-document";
import { createDashboardStore } from "./store";
import {
  documentFromTemplates,
  mergeTemplates,
  type Template,
} from "./templates";

/** Answers the User's Templates; a Product without Templates has none. */
export type LoadTemplates = () => Promise<readonly Template[]>;

const noTemplates: LoadTemplates = async () => [];

/**
 * The document to show and the Revision it was saved at, or `null` when what
 * is stored cannot be read. A first Dashboard is built from the User's
 * Templates and not saved until its User edits it (ADR 0009), so it has no
 * Revision. A saved one is brought up to the current Templates, which is
 * saved only with what the User next saves: an edit, or a Tab chosen. A
 * document a newer release saved is shown read-only, as it is (ADR 0008).
 */
function read(stored: StoredDocument | null, templates: readonly Template[]) {
  if (!stored) {
    return { document: documentFromTemplates(templates), revision: null };
  }
  const current = readDocument(stored.document);
  const document = current
    ? mergeTemplates(current, templates)
    : readNewerDocument(stored.document);
  return document && { document, revision: stored.revision };
}

/**
 * One Dashboard's life with its adapter (ADR 0008): it loads the Dashboard
 * document, saves each edit through the autosave queue, and on a stale
 * Revision waits for the User's choice. Lives outside React; the
 * `Dashboard` component starts and stops it. Its methods may be passed as
 * event handlers.
 */
export class DashboardSession {
  readonly store = createDashboardStore();
  #autosave: Autosave | null = null;
  #loading = false;
  /** The Templates read with the document, for the one a conflict brings. */
  // Stryker disable next-line ArrayDeclaration: `#load` sets it before any save, so before any conflict
  #templates: readonly Template[] = [];

  constructor(
    private readonly adapter: PersistenceAdapter,
    private readonly loadTemplates: LoadTemplates = noTemplates
  ) {}

  async #load() {
    this.#loading = true;
    const { store } = this;
    store.setState({ loadFailed: false });
    const loaded = await Promise.all([
      this.adapter.load(),
      this.loadTemplates(),
    ]).then(
      ([stored, templates]) => {
        this.#templates = templates;
        return read(stored, templates);
      },
      // Stryker disable next-line ArrowFunction: null and undefined both fail
      () => null
    );
    this.#loading = false;
    if (!loaded) {
      store.setState({ loadFailed: true });
      return;
    }
    this.#autosave = new Autosave(this.adapter, loaded.revision, {
      status: (saveStatus) => store.setState({ saveStatus }),
      conflict: (stored) =>
        store.setState({
          conflict: {
            stored,
            document: this.#readStored(stored),
          },
        }),
    });
    store.setState({ document: loaded.document });
  }

  /**
   * The stored document a conflict offers, brought up to the Templates read
   * with the document, as a load would bring it (ADR 0009); `null` when it
   * cannot be read.
   */
  #readStored(stored: StoredDocument | null) {
    const document = stored && readDocument(stored.document);
    return document && mergeTemplates(document, this.#templates);
  }

  #resolve(
    choose: (autosave: Autosave, stored: StoredDocument | null) => void
  ) {
    const { conflict } = this.store.getState();
    if (!this.#autosave || !conflict) return;
    this.store.setState({ conflict: null });
    choose(this.#autosave, conflict.stored);
  }

  /** Loads the document the first time; picks saving up again after. */
  start = () => {
    if (this.#autosave) this.#autosave.start();
    else if (!this.#loading) void this.#load();
  };

  /** Saves what is waiting now, and schedules nothing more. */
  stop = () => {
    this.#autosave?.stop();
  };

  /** Retries a failed save now. */
  retry = () => {
    this.#autosave?.retryNow();
  };

  /** Asks the browser to warn before the page goes while an edit is unsaved. */
  #warnBeforeUnload = (event: BeforeUnloadEvent) => {
    if (this.#autosave?.unsaved) event.preventDefault();
  };

  /**
   * Starts, and warns before the page unloads with an edit unsaved. Returns
   * the cleanup: an effect for the `Dashboard` component.
   */
  mount = () => {
    this.start();
    window.addEventListener("beforeunload", this.#warnBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", this.#warnBeforeUnload);
      this.stop();
    };
  };

  /**
   * Applies a change to the loaded document and hands what changed to
   * `keep`. Before the document has loaded, does nothing.
   */
  #apply(
    change: (document: DashboardDocument) => DashboardDocument,
    keep: (autosave: Autosave, document: DashboardDocument) => void
  ) {
    const autosave = this.#autosave;
    if (!autosave) return;
    // The document arrives with the autosave queue, in `#load`.
    const current = this.store.getState().document as DashboardDocument;
    const document = change(current);
    if (document === current) return;
    this.store.setState({ document });
    keep(autosave, document);
  }

  /**
   * Applies a change to the document, and saves it. Does nothing to a
   * read-only document: nothing is ever saved over it.
   */
  edit = (change: (document: DashboardDocument) => DashboardDocument) => {
    this.#apply(
      (current) => (isFromNewerRelease(current) ? current : change(current)),
      (autosave, document) => autosave.schedule(document)
    );
  };

  /**
   * Shows a Tab. Choosing a Tab is not an edit (ADR 0009): a Dashboard never
   * saved stays unsaved, and a read-only document shows its Tabs unsaved too.
   */
  show = (tabId: string) => {
    this.#apply(
      (current) => showTab(current, tabId),
      (autosave, document) => {
        if (!isFromNewerRelease(document)) autosave.note(document);
      }
    );
  };

  /** Resolves a conflict with the stored document. */
  useStored = () => {
    const other = this.store.getState().conflict?.document;
    if (!other) return;
    this.#resolve((autosave, stored) => {
      // A readable document means something is stored.
      autosave.useStored(stored as StoredDocument);
      this.store.setState({ document: other });
    });
  };

  /** Resolves a conflict by saving the User's own document over it. */
  keepMine = () => {
    this.#resolve((autosave, stored) => autosave.keepMine(stored));
  };
}
