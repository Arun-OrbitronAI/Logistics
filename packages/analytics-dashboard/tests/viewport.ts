import { vi } from "vitest";
import { settle } from "./stubs";

/**
 * Where an element is, as the browser would see it: on screen, near the
 * viewport (within the margin the framework mounts at), or far from it.
 */
export type Position = "on-screen" | "near" | "far";

type Viewport = {
  positions: Map<Element, Position>;
  observers: Set<FakeObserver>;
};

/**
 * An IntersectionObserver over a fake viewport. An observer with no root
 * margin (or a zero one) sees only what is on screen; one with a margin also
 * sees what is near.
 */
class FakeObserver {
  readonly elements = new Set<Element>();
  private readonly reachesNear: boolean;

  constructor(
    private readonly viewport: Viewport,
    private readonly callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {}
  ) {
    this.reachesNear = /[1-9]/.test(options.rootMargin ?? "");
    viewport.observers.add(this);
  }

  observe(element: Element) {
    if (!(element instanceof Element)) {
      throw new TypeError("IntersectionObserver.observe needs an Element.");
    }
    this.elements.add(element);
    queueMicrotask(() => this.report(element));
  }

  unobserve(element: Element) {
    this.elements.delete(element);
  }

  disconnect() {
    this.elements.clear();
    this.viewport.observers.delete(this);
  }

  takeRecords() {
    return [];
  }

  report(element: Element) {
    if (!this.elements.has(element)) return;
    const position = this.viewport.positions.get(element) ?? "far";
    const isIntersecting =
      position === "on-screen" || (this.reachesNear && position === "near");
    this.callback(
      [{ target: element, isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }
}

/**
 * Stands in for IntersectionObserver. Every observed element starts far
 * away; `place` moves it, and tells each observer watching it, as a browser
 * would after a scroll.
 */
export function fakeViewport() {
  const viewport: Viewport = { positions: new Map(), observers: new Set() };
  vi.stubGlobal(
    "IntersectionObserver",
    class extends FakeObserver {
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit
      ) {
        super(viewport, callback, options);
      }
    }
  );

  return {
    async place(element: Element, position: Position) {
      viewport.positions.set(element, position);
      for (const observer of viewport.observers) observer.report(element);
      await settle();
    },
    /** Whether any observer still watches `element`. */
    watched(element: Element) {
      return [...viewport.observers].some((observer) =>
        observer.elements.has(element)
      );
    },
  };
}

/** Hides or shows the page, as switching browser tabs does. */
export async function setPageHidden(hidden: boolean) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: hidden ? "hidden" : "visible",
  });
  document.dispatchEvent(new Event("visibilitychange"));
  await settle();
}

/** Puts back the page's own visibility and IntersectionObserver. */
export function restoreViewport() {
  delete (document as { visibilityState?: unknown }).visibilityState;
  vi.unstubAllGlobals();
}
