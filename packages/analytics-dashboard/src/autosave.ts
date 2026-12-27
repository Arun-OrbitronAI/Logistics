import type { DashboardDocument } from "./document";
import {
  type PersistenceAdapter,
  StaleRevisionError,
  type StoredDocument,
} from "./persistence";

/** How long after the last edit the document is saved. */
export const DEBOUNCE_MS = 1000;

/** How long to wait before retry number `attempt` (from 0) of a failed save. */
export function retryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 30_000);
}

/**
 * Where saving stands: nothing edited yet, a save in flight, every change
 * saved, waiting to retry a failed save, or stopped on a conflict until the
 * User chooses.
 */
export type SaveStatus = "idle" | "saving" | "saved" | "retrying" | "conflict";

export type AutosaveEvents = {
  status: (status: SaveStatus) => void;
  conflict: (stored: StoredDocument | null) => void;
};

/**
 * The queue that saves a Dashboard document through its adapter, outside
 * React. One save is in flight at a time, always of the latest edit: edits
 * during a save, or while a failed one waits to retry, ride on the next.
 */
export class Autosave {
  #pending: DashboardDocument | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #saving = false;
  #failures = 0;
  #conflicted = false;
  #stopped = false;

  constructor(
    private readonly adapter: PersistenceAdapter,
    private revision: string | null,
    private readonly events: AutosaveEvents
  ) {}

  #wait(ms: number) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#save(), ms);
  }

  async #save() {
    if (this.#saving || this.#conflicted || this.#pending === null) return;
    const document = this.#pending;
    this.#pending = null;
    this.#saving = true;
    this.events.status("saving");
    try {
      const saved = await this.adapter.save(document, this.revision);
      this.revision = saved.revision;
      this.#failures = 0;
      this.#saving = false;
      this.events.status("saved");
      // Saves an edit made during this save; does nothing without one.
      this.#wait(this.#stopped ? 0 : DEBOUNCE_MS);
    } catch (error) {
      this.#saving = false;
      this.#pending ??= document;
      this.#failed(error);
    }
  }

  #failed(error: unknown) {
    if (error instanceof StaleRevisionError) {
      // The retries end here: saving waits on the User's choice, not a timer.
      this.#failures = 0;
      this.#conflicted = true;
      this.events.status("conflict");
      this.events.conflict(error.stored);
      return;
    }
    this.events.status("retrying");
    if (!this.#stopped) this.#wait(retryDelay(this.#failures));
    this.#failures += 1;
  }

  /** Whether an edit is not saved yet: waiting, in flight, or in conflict. */
  get unsaved(): boolean {
    return this.#pending !== null || this.#saving || this.#conflicted;
  }

  /** The User asked to retry a failed save now, not on the backoff. */
  retryNow() {
    // The backoff's timer may stay: `#save` ignores it while this one runs,
    // and replaces it after.
    if (this.#failures === 0) return;
    void this.#save();
  }

  /** Saves `document` once the User pauses, or with the next retry. */
  schedule(document: DashboardDocument) {
    this.#pending = document;
    if (!this.#saving && this.#failures === 0 && !this.#stopped) {
      this.#wait(DEBOUNCE_MS);
    }
  }

  /**
   * Keeps a change that is not an edit, such as the Tab shown. It is saved
   * like an edit once the Dashboard has been saved or an edit is on its way;
   * until then it waits for the first edit to carry it (ADR 0009).
   */
  note(document: DashboardDocument) {
    if (this.revision === null && !this.unsaved) return;
    this.schedule(document);
  }

  /** The User chose the stored document: what was waiting is dropped. */
  useStored(stored: StoredDocument) {
    this.revision = stored.revision;
    this.#pending = null;
    this.#conflicted = false;
    this.events.status("saved");
  }

  /** The User chose their own document: it overwrites the stored one. */
  keepMine(stored: StoredDocument | null) {
    this.revision = stored?.revision ?? null;
    this.#conflicted = false;
    void this.#save();
  }

  /** Saves what is waiting now, and stops waiting or retrying after. */
  stop() {
    this.#stopped = true;
    clearTimeout(this.#timer);
    void this.#save();
  }

  /** Picks up again after `stop`. */
  start() {
    this.#stopped = false;
    this.#wait(DEBOUNCE_MS);
  }
}
