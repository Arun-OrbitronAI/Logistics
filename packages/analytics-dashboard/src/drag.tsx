import { lazy, type RefObject, Suspense, useRef, useState } from "react";

/** One item that can be dragged: its id, and its name for a screen reader. */
export type DragItem = { id: string; label: string };

/** A drop: the dropped item's id, and where it then is among the items. */
export type Drop = { id: string; toIndex: number };

export type DragLayerProps = {
  /** Holds the items: each marked `data-drag-item`, its handle `data-drag-handle`. */
  root: RefObject<HTMLElement | null>;
  /** Names the items' list: a Tab's Placements, or the tab bar. */
  group: string;
  /** The items, in the order they are shown. */
  items: readonly DragItem[];
  /** Told of each drop somewhere new. */
  onDrop: (drop: Drop) => void;
  /** Says what a drag does, in the Dashboard's live region. */
  say: (text: string) => void;
  /** Told whether the items can be dragged now: dnd-kit has loaded. */
  onReady: (ready: boolean) => void;
};

const LazyDraggables = lazy(() =>
  import("./drag-layer").then(({ Draggables }) => ({ default: Draggables }))
);

/**
 * The list whose items a `DragLayer` drags: `marks` go on it, `ref` and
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
 * Lets the User drag the items under `root` by their handles, in Edit mode:
 * a pointer, or the keyboard (Space to pick up, the arrow keys, Space to
 * drop, Escape to put back). Keyboard drag is best-effort; the Move menu is
 * the accessible way to rearrange. A drop where the item started, or one put
 * back, changes nothing. dnd-kit loads only once Edit mode is entered, and
 * the items are never remounted for it: their Widgets keep their data.
 */
export function DragLayer(props: DragLayerProps) {
  return (
    <Suspense fallback={null}>
      <LazyDraggables {...props} />
    </Suspense>
  );
}

/** The button an item is dragged by, named for the item. */
export function DragHandle({ label }: { label: string }) {
  return (
    <button
      type="button"
      aria-label={`Drag ${label}`}
      data-drag-handle=""
      className="ad:cursor-grab ad:touch-none ad:rounded-ad ad:p-1 ad:text-ad-muted-foreground ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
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
