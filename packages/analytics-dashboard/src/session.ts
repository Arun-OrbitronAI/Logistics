import { Autosave } from "./autosave";
import { createDocument, type DashboardDocument } from "./document";
import { newId } from "./ids";
import type { PersistenceAdapter, StoredDocument } from "./persistence";
import { readDocument } from "./read-document";
import { createDashboardStore } from "./store";

function readOrNull(value: unknown): DashboardDocument | null {
  try {
    return readDocument(value);
  } catch {
    return null;
  }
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

  constructor(private readonly adapter: PersistenceAdapter) {}

  async #load() {
    this.#loading = true;
    const { store } = this;
    store.setState({ loadFailed: false });
    try {
      const stored = await this.adapter.load();
      // A first Dashboard is not saved until its User edits it (ADR 0009).
      const document = stored
        ? readDocument(stored.document)
        : createDocument({ id: newId(), name: "Overview" });
      this.#autosave = new Autosave(this.adapter, stored?.revision ?? null, {
        status: (saveStatus) => store.setState({ saveStatus }),
        conflict: (stored) =>
          store.setState({
            conflict: { stored, document: readOrNull(stored.document) },
          }),
      });
      store.setState({ document });
    } catch {
      store.setState({ loadFailed: true });
    }
    this.#loading = false;
  }

  #resolve(choose: (autosave: Autosave, stored: StoredDocument) => void) {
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

  /** Applies a change to the document, and saves it. */
  edit = (change: (document: DashboardDocument) => DashboardDocument) => {
    const current = this.store.getState().document;
    if (!current || !this.#autosave) return;
    const document = change(current);
    if (document === current) return;
    this.store.setState({ document });
    this.#autosave.schedule(document);
  };

  /** Resolves a conflict with the stored document. */
  useOtherVersion = () => {
    const other = this.store.getState().conflict?.document;
    if (!other) return;
    this.#resolve((autosave, stored) => {
      autosave.useStored(stored);
      this.store.setState({ document: other });
    });
  };

  /** Resolves a conflict by saving the User's own document over it. */
  keepMine = () => {
    this.#resolve((autosave, stored) => autosave.keepMine(stored));
  };
}
