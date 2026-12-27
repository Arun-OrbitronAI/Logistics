import { act, render } from "@testing-library/react";
import {
  createMemoryAdapter,
  Dashboard,
  type DashboardDocument,
  defineWidget,
  type FetchContext,
  SCHEMA_VERSION,
  type Widget,
  type WidgetDefinition,
  type WidgetProps,
} from "@arun-orbitronai/analytics-dashboard";

/** One call of a stub Widget's `dataFetcher`, settled by the test. */
export type Fetch = {
  context: FetchContext;
  resolve: (data: string) => void;
  reject: (reason?: unknown) => void;
};

/** A Widget whose data arrives only when the test says so. */
export type StubWidget = {
  widget: Widget;
  fetches: Fetch[];
  /** The props each render of the Widget's component received. */
  props: WidgetProps<string>[];
  componentLoads: () => number;
};

export function stubWidget(
  id: string,
  options: Partial<WidgetDefinition<string>> = {}
): StubWidget {
  const fetches: Fetch[] = [];
  const props: WidgetProps<string>[] = [];
  let loads = 0;
  function Shown(received: WidgetProps<string>) {
    props.push(received);
    return <p>Data: {received.data}</p>;
  }
  const widget = defineWidget<string>({
    id,
    meta: { title: `Title of ${id}`, description: `About ${id}` },
    defaultSize: { columns: 1, rows: 1 },
    dataFetcher: (context) =>
      new Promise<string>((resolve, reject) => {
        fetches.push({ context, resolve, reject });
      }),
    loadComponent: async () => {
      loads += 1;
      return Shown;
    },
    ...options,
  });
  return { widget, fetches, props, componentLoads: () => loads };
}

/** A Dashboard document with one Tab, "Overview", holding each Widget once. */
export function documentWith(...widgetIds: string[]): DashboardDocument {
  return {
    schemaVersion: SCHEMA_VERSION,
    activeTabId: "overview",
    tabs: [
      {
        id: "overview",
        name: "Overview",
        templateId: null,
        edited: false,
        placements: widgetIds.map((widgetId) => ({
          id: `placement-${widgetId}`,
          widgetId,
          size: { columns: 1, rows: 1 },
        })),
      },
    ],
  };
}

/** Lets every settled promise run its callbacks, and React render. */
export async function settle() {
  await act(async () => {
    for (let tick = 0; tick < 10; tick += 1) await Promise.resolve();
  });
}

export async function renderDashboard(
  widgets: Widget[],
  document: DashboardDocument
) {
  const view = render(
    <Dashboard
      canAccessWidget={() => true}
      widgets={widgets}
      adapter={createMemoryAdapter(document)}
    />
  );
  await settle();
  return view;
}

/** Resolves the latest fetch of a stub Widget and waits for the render. */
export async function resolveLatest(stub: StubWidget, data: string) {
  stub.fetches.at(-1)?.resolve(data);
  await settle();
}

export async function rejectLatest(stub: StubWidget) {
  stub.fetches.at(-1)?.reject(new Error("The stub failed."));
  await settle();
}
