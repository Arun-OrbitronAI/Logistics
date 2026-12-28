// Loaded lazily, in Edit mode only, through `drag.tsx`, with dnd-kit bundled
// in (ADR 0019).
import { Accessibility } from "@dnd-kit/dom";
import {
  DragDropProvider,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { useEffect, useLayoutEffect, useState } from "react";
import type { DragLayerProps, Movable } from "./drag";

/** What a dragged Movable carries: its name, for what a screen reader hears. */
type Dragged = { label: string };

function labelOf(data: unknown) {
  return (data as Dragged).label;
}

/** A Movable's elements on the page: the Movable, and the handle it is dragged by. */
type Found = { element: Element; handle: Element | undefined };

/**
 * Each Movable's elements under `root`: the one marked `data-movable` with its
 * id, and in it the one marked `data-drag-handle`.
 */
function findMovables(root: HTMLElement): Map<string, Found> {
  const found = new Map<string, Found>();
  for (const element of root.querySelectorAll<HTMLElement>("[data-movable]")) {
    found.set(element.dataset.movable as string, {
      element,
      handle: element.querySelector("[data-drag-handle]") ?? undefined,
    });
  }
  return found;
}

/** Makes one Movable sortable. It renders nothing: the Movable is on the page. */
function Sortable({
  movable,
  index,
  group,
  found,
}: {
  movable: Movable;
  index: number;
  group: string;
  found: Found;
}) {
  useSortable<Dragged>({
    id: movable.id,
    index,
    group,
    data: { label: movable.label },
    element: found.element,
    handle: found.handle,
  });
  return null;
}

/**
 * What the layer does as a drag starts and ends: says it, and on a drop
 * calls `onDrop`, which leaves a drop where the Movable started as it is.
 */
function dragEvents({ onDrop, say }: Pick<DragLayerProps, "onDrop" | "say">) {
  return {
    onDragStart: ({ operation: { source } }: DragStartEvent) =>
      say(
        // Stryker disable next-line OptionalChaining: a drag always has a source
        `Picked up ${labelOf(source?.data)}. Move it with the arrow keys, drop it with Space, or put it back with Escape.`
      ),
    onDragEnd: ({ operation: { source }, canceled }: DragEndEvent) => {
      // Stryker disable next-line ConditionalExpression: every Movable here is sortable
      if (!isSortable(source)) return;
      if (canceled) {
        say(`Put ${labelOf(source.data)} back where it was.`);
        return;
      }
      onDrop({ id: String(source.id), toIndex: source.index });
    },
  };
}

/**
 * Makes the Movables under `root` sortable, by their handles, with a pointer or
 * the keyboard, and calls `onReady` once they are. What a screen reader
 * hears goes through `say`, not dnd-kit's own live region (ADR 0019).
 */
export function Draggables({
  root,
  group,
  movables,
  onReady,
  ...events
}: DragLayerProps) {
  const [found, setFound] = useState<Map<string, Found>>(new Map());
  const ids = String(movables.map(({ id }) => id));
  useLayoutEffect(() => {
    // The root is mounted before the layer is: it is the layer's sibling.
    setFound(findMovables(root.current as HTMLElement));
  }, [root, ids]);
  // Stryker disable ArrayDeclaration: onReady is a state setter, which never changes
  useEffect(() => {
    onReady(true);
    return () => onReady(false);
  }, [onReady]);
  // Stryker restore ArrayDeclaration
  return (
    <DragDropProvider
      plugins={(defaults) =>
        defaults.filter((plugin) => plugin !== Accessibility)
      }
      {...dragEvents(events)}
    >
      {movables.map((movable, index) => {
        const elements = found.get(movable.id);
        return (
          elements && (
            <Sortable
              key={movable.id}
              movable={movable}
              index={index}
              group={group}
              found={elements}
            />
          )
        );
      })}
    </DragDropProvider>
  );
}
