// PROTOTYPE, throwaway: the engine spike. @dnd-kit/react 0.5.4 over an ordered list,
// laid out by CSS Grid sparse auto-placement, announced by name, never by id.
import {
  Accessibility,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  KeyboardSensor,
} from "@dnd-kit/dom";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "~/lib/utils";

type Named = { name: string };

const nameOf = (s: { data?: unknown } | null | undefined) =>
  (s?.data as Named | undefined)?.name ?? "item";
const position = (s: unknown, total: number) =>
  isSortable(s as never)
    ? `position ${(s as { index: number }).index + 1} of ${total}`
    : "";

/**
 * One drag-and-drop list. `noun` is what the screen calls the items ("widget", "tab").
 * `keyboard: false` drops the keyboard sensor (Tabs, where the ARIA tab pattern owns the arrow keys).
 */
export function SortableList(props: {
  total: number;
  noun: string;
  keyboard?: boolean;
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const { total, noun } = props;
  return (
    <DragDropProvider
      sensors={(defaults) =>
        props.keyboard === false
          ? defaults.filter((s) => s !== KeyboardSensor)
          : defaults
      }
      plugins={(defaults) => [
        ...defaults.filter((p) => p !== Accessibility),
        Accessibility.configure({
          screenReaderInstructions: {
            draggable: `To move this ${noun}, press Space to pick it up. Use the arrow keys to move it, Space to drop it, or Escape to cancel. The ${noun} menu also has Move actions.`,
          },
          announcements: {
            dragstart: ({ operation }: DragStartEvent) =>
              `Picked up ${nameOf(operation.source)}, ${position(operation.source, total)}.`,
            dragover: ({ operation }: DragOverEvent) =>
              `${nameOf(operation.source)} is now at ${position(operation.source, total)}.`,
            dragend: ({ operation, canceled }: DragEndEvent) =>
              canceled
                ? `Move cancelled. ${nameOf(operation.source)} is back where it was.`
                : `Dropped ${nameOf(operation.source)} at ${position(operation.source, total)}.`,
          },
        }),
      ]}
      onDragEnd={(event) => {
        const { source } = event.operation;
        if (event.canceled || !isSortable(source)) return;
        if (source.initialIndex !== source.index)
          props.onMove(source.initialIndex, source.index);
      }}
    >
      {props.children}
    </DragDropProvider>
  );
}

/** A sortable item. Pass `handle: true` to get a separate handleRef; otherwise the whole element drags. */
export function useSortableItem(
  id: string,
  index: number,
  name: string,
  opts: { disabled?: boolean; group?: string } = {}
) {
  return useSortable({
    id,
    index,
    data: { name },
    disabled: opts.disabled,
    group: opts.group,
  });
}

// Column count by the framework root's own width (container queries), not the viewport.
export const GRID =
  "proto-grid grid grid-cols-1 gap-3 [grid-auto-rows:150px] @[600px]:grid-cols-2 @[900px]:grid-cols-3 @[1200px]:grid-cols-4";

const COL: Record<number, string> = {
  1: "col-span-1",
  2: "col-span-1 @[600px]:col-span-2",
  3: "col-span-1 @[600px]:col-span-2 @[900px]:col-span-3",
  4: "col-span-1 @[600px]:col-span-2 @[900px]:col-span-3 @[1200px]:col-span-4",
};
const ROW: Record<number, string> = {
  1: "row-span-1",
  2: "row-span-2",
  3: "row-span-3",
  4: "row-span-4",
};

/** Span classes for a w×h Placement, capped at the current column count. */
export const spanClass = (w: number, h: number) => cn(COL[w], ROW[h]);

/** The column count the grid is showing now, for the prototype's state readout. */
export function useColumns() {
  const ref = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(4);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      setCols(w >= 1200 ? 4 : w >= 900 ? 3 : w >= 600 ? 2 : 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, cols };
}
