import { lazy, type RefObject, Suspense, useRef, useState } from "react";
import type { Messages } from "./messages";

/** One Movable that can be dragged: its id, and its name for a screen reader. */
export type Movable = { id: string; name: string };

/** What a drag says of the Movable it names, from the Dashboard's `messages`. */
export type DragWords = {
  pickedUp: (name: string) => string;
  putBack: (name: string) => string;
};

export const placementWords = (messages: Messages): DragWords => ({
  pickedUp: messages.placementPickedUp,
  putBack: messages.placementPutBack,
});

export const tabWords = (messages: Messages): DragWords => ({
  pickedUp: messages.tabPickedUp,
  putBack: messages.tabPutBack,
});

/** A drop: the dropped Movable's id, and where it then is among the Movables. */
export type Drop = { id: string; toIndex: number };

export type DragLayerProps = {
  /** Holds the Movables: each marked `data-movable`, its handle `data-drag-handle`. */
  root: RefObject<HTMLElement | null>;
  /** Names the Movables' list: a Tab's Placements, or the tab bar. */
  group: string;
  /** The Movables, in the order they are shown. */
  movables: readonly Movable[];
  /** Told of each drop somewhere new. */
  onDrop: (drop: Drop) => void;
  words: DragWords;
  /** Says what a drag does, in the Dashboard's live region. */
  say: (text: string) => void;
  /** Told whether the Movables can be dragged now: dnd-kit has loaded. */
  onReady: (ready: boolean) => void;
};

const LazyDraggables = lazy(() =>
  import("./drag-layer").then(({ Draggables }) => ({ default: Draggables }))
);

/**
 * The list whose Movables a `DragLayer` drags: `marks` go on it, `ref` and
 * `data-drag-ready`, which marks it once they can be dragged, for a test or
 * a style to wait on; `layer` goes on the `DragLayer`.
 */
export function useDragList<T extends HTMLElement>() {
  const root = useRef<T>(null);
  const [ready, setReady] = useState(false);
  return {
    marks: { ref: root, "data-drag-ready": ready || undefined },
    layer: { root, onReady: setReady },
  };
}

/**
 * Lets the User drag the Movables under `root` by their handles, in Edit mode:
 * a pointer, or the keyboard (Space to pick up, the arrow keys, Space to
 * drop, Escape to put back), best-effort beside the Move menu (ADR 0019). A
 * drop where the Movable started, or one put back, changes nothing. dnd-kit
 * loads only once Edit mode is entered, and the Movables are never remounted
 * for it: their Widgets keep their data.
 */
export function DragLayer(props: DragLayerProps) {
  return (
    <Suspense fallback={null}>
      <LazyDraggables {...props} />
    </Suspense>
  );
}

/** The button a Movable is dragged by; `label` names the Movable. */
export function DragHandle({ label }: { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      data-drag-handle=""
      className="ad:inline-flex ad:min-h-6 ad:min-w-6 ad:cursor-grab ad:touch-none ad:items-center ad:justify-center ad:rounded-ad ad:p-1 ad:text-ad-muted-foreground ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 10 16"
        width="10"
        height="16"
        fill="currentColor"
      >
        <circle cx="2" cy="2" r="1.5" />
        <circle cx="8" cy="2" r="1.5" />
        <circle cx="2" cy="8" r="1.5" />
        <circle cx="8" cy="8" r="1.5" />
        <circle cx="2" cy="14" r="1.5" />
        <circle cx="8" cy="14" r="1.5" />
      </svg>
    </button>
  );
}
