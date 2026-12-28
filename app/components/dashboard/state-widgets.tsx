import {
  defineWidget,
  type Widget,
} from "@arun-orbitronai/analytics-dashboard";
import { statCardWidget } from "@arun-orbitronai/analytics-dashboard/widgets";
import { STATE_WIDGET_SIZE, StateWidgetId } from "~/modules/dashboards";

// The states page's Widgets: each one's data never arrives, arrives empty,
// fails, fails only after it first loaded, or arrives, so the Frame shows
// each of its states side by side.

/** Data that never arrives: it waits until the Frame gives up on it. */
function never(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
  });
}

/**
 * The states page's Widgets, made for one page: the stale Widget loads once,
 * then fails each refresh, polled every 5 seconds.
 */
export function createStateWidgets(): Widget[] {
  let staleLoads = 0;
  return [
    statCardWidget({
      id: StateWidgetId.Loading,
      meta: { title: "Loading", description: "Its data never arrives." },
      dataFetcher: ({ signal }) => never(signal),
    }),
    defineWidget({
      id: StateWidgetId.Empty,
      meta: { title: "Empty", description: "Its data is always empty." },
      defaultSize: STATE_WIDGET_SIZE,
      dataFetcher: async () => [] as string[],
      isEmpty: (data) => data.length === 0,
      loadComponent: async () =>
        function Empty({ data }: { data: string[] }) {
          return <p>{data.join(", ")}</p>;
        },
    }),
    statCardWidget({
      id: StateWidgetId.Error,
      meta: { title: "Error", description: "Its data always fails." },
      dataFetcher: async () => {
        throw new Error("This Widget always fails.");
      },
    }),
    statCardWidget({
      id: StateWidgetId.Stale,
      meta: {
        title: "Stale",
        description: "Loads once, then fails every refresh.",
      },
      pollingIntervalMs: 5000,
      dataFetcher: async () => {
        staleLoads += 1;
        if (staleLoads > 1) throw new Error("The refresh failed.");
        return { value: 42 };
      },
    }),
    statCardWidget({
      id: StateWidgetId.Ready,
      meta: { title: "Ready", description: "Its data always arrives." },
      dataFetcher: async () => ({ value: 7 }),
    }),
  ];
}
