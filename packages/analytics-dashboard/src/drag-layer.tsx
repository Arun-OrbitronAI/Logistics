// Loaded lazily, in Edit mode only, through `drag.tsx`: dnd-kit is bundled
// into this chunk, so a Dashboard that is only looked at never loads it.
import { Accessibility } from "@dnd-kit/dom";
import {
  DragDropProvider,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { useEffect, useLayoutEffect, useState } from "react";
import type { DragLayerProps, DragItem } from "./drag";

/** What a dragged item carries: its name, for what a screen reader hears. */
type Dragged = { label: string };

function labelOf(data: unknown) {
  return (data as Dragged).label;
}

/** An item's elements on the page: the item, and the handle it is dragged by. */
type Found = { element: Element; handle: Element | undefined };

/**
 * Each item's elements under `root`: the one marked `data-drag-item` with its
 * id, and in it the one marked `data-drag-handle`.
 */
function findItems(root: HTMLElement): Map<string, Found> {
  const found = new Map<string, Found>();
  for (const element of root.querySelectorAll<HTMLElement>(
    "[data-drag-item]"
  )) {
    found.set(element.dataset.dragItem as string, {
      element,
      handle: element.querySelector("[data-drag-handle]") ?? undefined,
    });
  }
  return found;
}

/** Makes one item sortable. It renders nothing: the item is on the page. */
function Sortable({
  item,
  index,
  group,
  found,
}: {
  item: DragItem;
  index: number;
  group: string;
  found: Found;
}) {
  useSortable<Dragged>({
    id: item.id,
    index,
    group,
    data: { label: item.label },
    element: found.element,
    handle: found.handle,
  });
  return null;
}

/**
 * What the layer does as a drag starts and ends: says it, and on a drop
 * calls `onDrop`, which leaves a drop where the item started as it is.
 */
function dragEvents({ onDrop, say }: Pick<DragLayerProps, "onDrop" | "say">) {
  return {
    onDragStart: ({ operation: { source } }: DragStartEvent) =>
      say(
        // Stryker disable next-line OptionalChaining: a drag always has a source
        `Picked up ${labelOf(source?.data)}. Move it with the arrow keys, drop it with Space, or put it back with Escape.`
      ),
    onDragEnd: ({ operation: { source }, canceled }: DragEndEvent) => {
      // Stryker disable next-line ConditionalExpression: every item here is sortable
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
 * Makes the items under `root` sortable, by their handles, with a pointer or
 * the keyboard, and calls `onReady` once they are. dnd-kit's own live region
 * is left out: it would be a second `status` beside the save status, and say
 * items by their ids. What a screen reader hears goes through `say` instead.
 */
export function Draggables({
  root,
  group,
  items,
  onReady,
  ...events
}: DragLayerProps) {
  const [found, setFound] = useState<Map<string, Found>>(new Map());
  const ids = String(items.map(({ id }) => id));
  useLayoutEffect(() => {
    // The root is mounted before the layer is: it is the layer's sibling.
    setFound(findItems(root.current as HTMLElement));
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
      {items.map((item, index) => {
        const elements = found.get(item.id);
        return (
          elements && (
            <Sortable
              key={item.id}
              item={item}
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
