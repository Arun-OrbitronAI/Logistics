import { useEffect, useState } from "react";

/** How far outside the viewport a Placement counts as near enough to load. */
export const NEAR_VIEWPORT = "50% 0px";

/** Where there is no IntersectionObserver, every element counts as seen. */
function canObserve() {
  return typeof IntersectionObserver !== "undefined";
}

/**
 * Whether `element` is within `rootMargin` of the viewport, or on screen
 * when there is no margin.
 */
export function useInViewport(
  element: Element | null,
  rootMargin?: string
): boolean {
  const [inViewport, setInViewport] = useState(() => !canObserve());
  useEffect(() => {
    if (element === null || !canObserve()) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setInViewport(entry.isIntersecting);
      },
      { rootMargin }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, rootMargin]);
  return inViewport;
}
