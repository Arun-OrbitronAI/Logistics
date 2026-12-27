import { useId } from "react";
import type { Placement } from "./document";
import type { DashboardStore, PlacementResult } from "./store";
import { usePlacementData } from "./use-placement-data";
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

const TIME = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });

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
  if (state === "loading") {
    return (
      <div className="ad:h-full ad:min-h-16 ad:animate-pulse ad:rounded-ad ad:bg-ad-border">
        <span className="ad:sr-only">Loading…</span>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className="ad:flex ad:flex-col ad:items-start ad:gap-2">
        <p className="ad:text-sm">This widget could not load.</p>
        <button
          type="button"
          onClick={onRetry}
          className="ad:rounded-ad ad:border ad:border-ad-input ad:px-3 ad:py-1 ad:text-sm ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          Retry
        </button>
      </div>
    );
  }
  if (state === "empty") {
    return (
      <p className="ad:text-sm ad:text-ad-muted-foreground">No data to show.</p>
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

function Status({ result }: { result: PlacementResult }) {
  const stale = result.loaded !== null && result.failed;
  return (
    <footer className="ad:flex ad:flex-wrap ad:gap-x-2 ad:text-xs ad:text-ad-muted-foreground">
      {stale && <p>Could not refresh: this data may be out of date.</p>}
      {result.refreshedAt !== null && (
        <p>
          Updated{" "}
          <time dateTime={new Date(result.refreshedAt).toISOString()}>
            {TIME.format(result.refreshedAt)}
          </time>
        </p>
      )}
    </footer>
  );
}

/**
 * Everything around a Placement's Widget (ADR 0010): its title, its loading,
 * empty, error and stale states, when it last refreshed, and its refresh.
 */
export function Frame({
  store,
  placement,
  widget,
}: {
  store: DashboardStore;
  placement: Placement;
  widget: RegisteredWidget;
}) {
  const { result, refresh } = usePlacementData(store, widget, placement.id);
  const titleId = useId();
  const { title } = widget.meta;
  const state = frameState(result, widget.isEmpty);
  return (
    <article
      aria-labelledby={titleId}
      aria-busy={result.fetching}
      data-state={state}
      data-columns={placement.size.columns}
      data-rows={placement.size.rows}
      className="ad-placement ad:flex ad:flex-col ad:gap-3 ad:rounded-ad ad:border ad:border-ad-border ad:bg-ad-card ad:p-4 ad:text-ad-card-foreground"
    >
      <header className="ad:flex ad:items-center ad:justify-between ad:gap-2">
        <h3 id={titleId} className="ad:text-sm ad:font-medium">
          {title}
        </h3>
        <button
          type="button"
          onClick={refresh}
          disabled={result.fetching}
          aria-label={`Refresh ${title}`}
          className="ad:rounded-ad ad:px-2 ad:text-sm ad:disabled:opacity-50 ad:outline-ad-ring ad:focus-visible:outline-2 ad:focus-visible:outline-offset-2"
        >
          ↻
        </button>
      </header>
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
