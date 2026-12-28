import { act, fireEvent } from "@testing-library/react";
import { vi } from "vitest";

/**
 * Lays the draggable Movables out as a browser would, for dnd-kit to measure:
 * each Movable in its list is a 100 px square, 10 px after the one before, in a
 * row. Also gives jsdom what dnd-kit reads that it lacks: an
 * IntersectionObserver and a ResizeObserver, which see nothing, and
 * animations, which finish at once. A Placement is then never near the viewport, so it does
 * not load: these tests are about where it is, not what it shows.
 */
export function layOutInARow() {
  class SeesNothing {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  vi.stubGlobal("IntersectionObserver", SeesNothing);
  vi.stubGlobal("ResizeObserver", SeesNothing);
  const noAnimations = () => [];
  // An animation that has finished as soon as it starts.
  const animate = () => ({ finished: Promise.resolve() });
  Object.assign(document, { getAnimations: noAnimations });
  Object.assign(Element.prototype, { getAnimations: noAnimations, animate });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const movable = this.closest("[data-movable]");
      const list = movable?.parentElement;
      if (!movable || !list) return new DOMRect(0, 0, 0, 0);
      return new DOMRect(
        [...list.children].indexOf(movable) * 110,
        0,
        100,
        100
      );
    }
  );
}

/** Puts back what `layOutInARow` stood in for. */
export function restoreLayout() {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (document as { getAnimations?: unknown }).getAnimations;
  delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
  delete (Element.prototype as { animate?: unknown }).animate;
}

/** Waits out dnd-kit's loading, its frames and its transitions. */
export const pause = (ms: number) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

/** Presses a key, as dnd-kit's keyboard sensor hears it, where focus is. */
export async function press(
  code: "Space" | "ArrowRight" | "ArrowLeft" | "Escape"
) {
  const key = code === "Space" ? " " : code;
  fireEvent.keyDown(document.activeElement as Element, { key, code });
  await pause(50);
}
