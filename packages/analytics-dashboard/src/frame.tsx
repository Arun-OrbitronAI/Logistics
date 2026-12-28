import { type ReactNode, useId, useState } from "react";
import { useStore } from "zustand";
import type { Placement } from "./document";
import { useFormatTime, useMessages } from "./language";
import type { DashboardStore, PlacementResult } from "./store";
import { usePlacementData } from "./use-placement-data";
import { NEAR_VIEWPORT, useInViewport } from "./viewport";
import type { RegisteredWidget } from "./widget";
import { WidgetBoundary } from "./widget-boundary";

/** What the Frame shows in place of, or as, the Widget's body. */
export type FrameState = "loading" | "error" | "empty" | "ready";

export function frameState(
  result: PlacementResult,
  isEmpty?: (data: unknown) => boolean
): FrameState {
  if (result.loaded) return isEmpty?.(result.loaded.data) ? "empty" : "ready";
  return result.failed ? "error" : "loading";
}

function Body({
  state,
  result,
  onRetry,
  onRenderError,
}: {
  state: FrameState;
  result: PlacementResult;
  onRetry: () => void;
  onRenderError: () => void;
}) {
  const messages = useMessages();
  if (state === "loading") {
    return (
      <div className="ad:h-full ad:min-h-16 ad:animate-pulse ad:rounded-ad ad:bg-ad-border">
        <span className="ad:sr-only">{messages.loadingPlacement}</span>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className="ad:flex ad:flex-col ad:items-start ad:gap-2">
        <p className="ad:text-sm">{messages.placementFailed}</p>
        <button
          type="button"
          onClick={onRetry}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          {messages.retry}
        </button>
      </div>
    );
  }
  if (state === "empty") {
    return (
      <p className="ad:text-sm ad:text-ad-muted-foreground">
        {messages.noData}
      </p>
    );
  }
  const { Component, data } = result.loaded as NonNullable<
    PlacementResult["loaded"]
  >;
  return (
    <WidgetBoundary onError={onRenderError}>
      <Component data={data} />
    </WidgetBoundary>
  );
}

/**
 * What Edit mode offers on a Placement: the handle it is dragged by, its
 * menus, and removing it.
 */
export type PlacementEdit = {
  handle: ReactNode;
  menus: ReactNode;
  onRemove: () => void;
};

/**
 * The title, then the controls. When they do not fit on one line the controls
 * move to the next together, so none is left on a line of its own.
 */
function Header({
  titleId,
  title,
  busy,
  onRefresh,
  edit,
}: {
  titleId: string;
  title: string;
  busy: boolean;
  onRefresh: () => void;
  edit?: PlacementEdit;
}) {
  const messages = useMessages();
  return (
    <header className="ad:flex ad:flex-wrap ad:items-center ad:gap-2">
      <div className="ad:me-auto ad:flex ad:min-w-0 ad:items-center ad:gap-2">
        {edit?.handle}
        <h3 id={titleId} className="ad:text-sm ad:font-medium">
          {title}
        </h3>
      </div>
      <div className="ad:ms-auto ad:flex ad:items-center ad:gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy}
          aria-label={messages.refresh(title)}
          className="ad:rounded-ad ad:px-2 ad:text-sm ad:disabled:opacity-50 ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          ↻
        </button>
        {edit?.menus}
        {edit && (
          <button
            type="button"
            onClick={edit.onRemove}
            aria-label={messages.remove(title)}
            className="ad:rounded-ad ad:px-2 ad:text-sm ad:text-ad-destructive ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
          >
            ✕
          </button>
        )}
      </div>
    </header>
  );
}

function Status({ result }: { result: PlacementResult }) {
  const messages = useMessages();
  const formatTime = useFormatTime();
  const stale = result.loaded !== null && result.failed;
  return (
    <footer className="ad:flex ad:flex-wrap ad:gap-x-2 ad:text-xs ad:text-ad-muted-foreground">
      {stale && <p>{messages.stale}</p>}
      {result.refreshedAt !== null && (
        <p>
          <time dateTime={new Date(result.refreshedAt).toISOString()}>
            {messages.updated(formatTime(result.refreshedAt))}
          </time>
        </p>
      )}
    </footer>
  );
}

/**
 * Whether a Placement should have loaded (it has come near the viewport, or
 * fetched before) and may poll (it is on screen). `ref` goes on the element
 * that is watched.
 */
function usePlacementVisibility(store: DashboardStore, placementId: string) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const fetchedBefore = useStore(
    store,
    (state) => placementId in state.results
  );
  const near = useInViewport(element, NEAR_VIEWPORT);
  const onScreen = useInViewport(element);
  return { ref: setElement, mounted: near || fetchedBefore, live: onScreen };
}

/**
 * Everything around a Placement's Widget (ADR 0010): its title, its loading,
 * empty, error and stale states, when it last refreshed, and its refresh.
 *
 * It loads its Widget and data only once it comes near the viewport, and
 * keeps them after. A Placement that has fetched before, on a Tab shown
 * again, loads at once and shows its last data meanwhile. It polls only while
 * it is on screen and the page is visible. In Edit mode it offers to remove
 * the Placement, and shows the handle it is dragged by and its menus, the
 * Move menu and *Copy to tab*, through `edit`.
 */
export function Frame({
  store,
  placement,
  widget,
  edit,
}: {
  store: DashboardStore;
  placement: Placement;
  widget: RegisteredWidget;
  edit?: PlacementEdit;
}) {
  const { ref, mounted, live } = usePlacementVisibility(store, placement.id);
  const { result, refresh } = usePlacementData(store, widget, {
    placementId: placement.id,
    mounted,
    live,
  });
  const titleId = useId();
  const { title } = widget.meta;
  const state = frameState(result, widget.isEmpty);
  return (
    <article
      ref={ref}
      aria-labelledby={titleId}
      aria-busy={result.fetching}
      data-state={state}
      data-columns={placement.size.columns}
      data-rows={placement.size.rows}
      data-movable={placement.id}
      className="ad-placement ad:flex ad:flex-col ad:gap-3 ad:rounded-ad ad:border ad:border-ad-border ad:bg-ad-card ad:p-4 ad:text-ad-card-foreground"
    >
      <Header
        titleId={titleId}
        title={title}
        busy={result.fetching}
        onRefresh={refresh}
        edit={edit}
      />
      <div className="ad:min-h-0 ad:flex-1">
        <Body
          state={state}
          result={result}
          onRetry={refresh}
          onRenderError={() => store.getState().renderFailed(placement.id)}
        />
      </div>
      <Status result={result} />
    </article>
  );
}
