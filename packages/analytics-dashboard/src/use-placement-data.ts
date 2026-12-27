import { useCallback, useEffect, useRef } from "react";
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
 * Fetches a Placement's data on mount, on `refresh` and on the Widget's
 * polling interval, and keeps the result in the Dashboard's store. A newer
 * fetch, or unmounting, aborts the one in flight; a poll skips its turn
 * while one is in flight, so a fetch slower than the interval still lands.
 */
export function usePlacementData(
  store: DashboardStore,
  widget: RegisteredWidget,
  placementId: string
) {
  const result = useStore(
    store,
    (state) => state.results[placementId] ?? NOT_FETCHED
  );
  const inFlight = useRef(new AbortController());

  const refresh = useCallback(() => {
    inFlight.current.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    const actions = store.getState();
    actions.fetchStarted(placementId);
    load(widget, placementId, controller.signal).then(
      (loaded) => {
        if (controller.signal.aborted) return;
        actions.fetchSucceeded(placementId, loaded, Date.now());
      },
      () => {
        if (controller.signal.aborted) return;
        actions.fetchFailed(placementId);
      }
    );
  }, [store, widget, placementId]);

  useEffect(() => {
    refresh();
    return () => inFlight.current.abort();
  }, [refresh]);

  const interval = widget.pollingIntervalMs;
  useEffect(() => {
    if (interval === undefined) return;
    const poll = () => {
      if (!store.getState().results[placementId]?.fetching) refresh();
    };
    const timer = setInterval(poll, interval);
    return () => clearInterval(timer);
  }, [store, placementId, refresh, interval]);

  return { result, refresh };
}
