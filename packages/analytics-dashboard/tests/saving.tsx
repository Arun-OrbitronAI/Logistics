import { act, render } from "@testing-library/react";
import { vi } from "vitest";
import {
  createMemoryAdapter,
  type DashboardDocument,
  type PersistenceAdapter,
} from "@arun-orbitronai/analytics-dashboard";
import { DashboardView } from "../src/dashboard";
import { DashboardSession } from "../src/session";
import { documentWith, settle } from "./stubs";

/** A one-Tab document whose Tab is called `name`. */
export function named(name: string): DashboardDocument {
  const document = documentWith();
  return { ...document, tabs: [{ ...document.tabs[0], name }] };
}

/** Names the document's first Tab: the edit these tests make. */
export const rename =
  (name: string) =>
  (document: DashboardDocument): DashboardDocument => ({
    ...document,
    tabs: [{ ...document.tabs[0], name }, ...document.tabs.slice(1)],
  });

type Outcome = "succeed" | "fail" | "hold";

/**
 * An in-memory adapter that records each save as the Tab name and Revision
 * it was given, and fails or holds the next saves when told to.
 */
export function recordingAdapter(initial?: DashboardDocument) {
  const inner = createMemoryAdapter(initial);
  const saves: { name: string; revision: string | null }[] = [];
  const outcomes: Outcome[] = [];
  const held: (() => void)[] = [];
  const adapter: PersistenceAdapter = {
    load: () => inner.load(),
    save: (document, revision) => {
      saves.push({ name: document.tabs[0].name, revision });
      const outcome = outcomes.shift() ?? "succeed";
      if (outcome === "fail") return Promise.reject(new Error("Offline."));
      if (outcome === "succeed") return inner.save(document, revision);
      return new Promise((resolve, reject) => {
        held.push(() => inner.save(document, revision).then(resolve, reject));
      });
    },
  };
  return {
    adapter,
    saves,
    /** What the next saves do, in order; after them, they succeed. */
    then: (...next: Outcome[]) => outcomes.push(...next),
    /** Lets the oldest held save through. */
    release: async () => {
      held.shift()?.();
      await settle();
    },
    stored: async () => (await inner.load())?.document as DashboardDocument,
    /** Another device saves `document` over the stored one. */
    saveElsewhere: async (document: DashboardDocument) => {
      const stored = await inner.load();
      await inner.save(document, stored?.revision ?? null);
    },
  };
}

export async function advance(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

/** Renders a Dashboard on a session the test can edit, as Edit mode does. */
export async function renderSession(adapter: PersistenceAdapter) {
  const session = new DashboardSession(adapter);
  const view = render(
    <DashboardView
      canAccessWidget={() => true}
      widgets={[]}
      session={session}
    />
  );
  act(() => session.start());
  await settle();
  const edit = (name: string) => act(() => session.edit(rename(name)));
  return { session, view, edit };
}
