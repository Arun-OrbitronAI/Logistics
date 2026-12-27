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
 * The list whose items a `DragLayer` drags: `ref` goes on it, and
 * `data-drag-ready` marks it once they can be dragged, for a test or a
 * style to wait on.
 */
export function useDragList<T extends HTMLElement>() {
  const root = useRef<T>(null);
  const [ready, setReady] = useState(false);
  return {
    root,
    onReady: setReady,
    marks: { ref: root, "data-drag-ready": ready ? "" : undefined },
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
export function DragHandle({
  label,
  focusKey,
}: {
  label: string;
  /** Names the handle, so focus can be given back to it after a drop. */
  focusKey: string;
}) {
  return (
    <button
      type="button"
      aria-label={`Drag ${label}`}
      data-drag-handle=""
      data-focus-key={focusKey}
      className="ad:cursor-grab ad:touch-none ad:rounded-ad ad:p-1 ad:text-ad-muted-foreground ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 10 16"
        width="10"
        height="16"
        fill="currentColor"
      >
        {[2, 8, 14].flatMap((y) =>
          [2, 8].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />)
        )}
      </svg>
    </button>
  );
}
