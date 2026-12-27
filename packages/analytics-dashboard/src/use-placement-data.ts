import { type RefObject, useCallback, useEffect, useRef } from "react";
import { useStore } from "zustand";
import { type DashboardStore, NOT_FETCHED } from "./store";
import type { RegisteredWidget } from "./widget";

async function load(
  widget: RegisteredWidget,
  placementId: string,
  signal: AbortSignal
) {
  const [Component, data] = await Promise.all([
    widget.component(),
    widget.dataFetcher({ signal, widgetId: widget.id, placementId }),
  ]);
  return { Component, data };
}

/**
 * Calls `poll` every `interval` ms while `live` and the page is visible. It
 * first calls it `interval` after `lastStarted`, or at once if that has
 * passed, and again so each time the page is shown.
 */
function usePolling(
  poll: () => void,
  lastStarted: RefObject<number>,
  { interval, live }: { interval: number | undefined; live: boolean }
) {
  useEffect(() => {
    if (interval === undefined || !live) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      poll();
      timer = setTimeout(tick, interval);
    };
    const resume = () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      timer = setTimeout(tick, lastStarted.current + interval - Date.now());
    };
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [poll, interval, live, lastStarted]);
}

/**
 * Fetches a Placement's data once `mounted`, on `refresh` and on the Widget's
 * polling interval, and keeps the result in the Dashboard's store. Polling
 * runs only while `live` and the page is visible: when it resumes, a poll that fell due
 * meanwhile runs at once. A poll skips its turn while a fetch is in flight,
 * so a fetch slower than the interval still lands. Unmounting, or a new
 * Widget, aborts the fetch in flight, and its result is ignored.
 */
export function usePlacementData(
  store: DashboardStore,
  widget: RegisteredWidget,
  {
    placementId,
    mounted,
    live,
  }: { placementId: string; mounted: boolean; live: boolean }
) {
  const result = useStore(
    store,
    (state) => state.results[placementId] ?? NOT_FETCHED
  );
  const inFlight = useRef<AbortController | null>(null);
  const lastStarted = useRef(0);

  const refresh = useCallback(() => {
    const controller = new AbortController();
    inFlight.current = controller;
    lastStarted.current = Date.now();
    const actions = store.getState();
    actions.fetchStarted(placementId);
    load(widget, placementId, controller.signal).then(
      (loaded) => {
        if (controller.signal.aborted) return;
        inFlight.current = null;
        actions.fetchSucceeded(placementId, loaded, Date.now());
      },
      () => {
        if (controller.signal.aborted) return;
        inFlight.current = null;
        actions.fetchFailed(placementId);
      }
    );
  }, [store, widget, placementId]);

  useEffect(() => {
    if (!mounted) return;
    refresh();
    return () => inFlight.current?.abort();
  }, [refresh, mounted]);

  const poll = useCallback(() => {
    if (inFlight.current === null) refresh();
  }, [refresh]);
  usePolling(poll, lastStarted, {
    interval: widget.pollingIntervalMs,
    live,
  });

  return { result, refresh };
}
