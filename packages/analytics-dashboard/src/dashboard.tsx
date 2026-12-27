import { useMemo, useState } from "react";
import { useStore } from "zustand";
import { activeTab, type DashboardDocument } from "./document";
import { Frame } from "./frame";
import { createDashboardStore } from "./store";
import { registerWidgets, type Widget } from "./widget";

export type DashboardProps = {
  /** Every Widget the Product registers, each made by `defineWidget`. */
  widgets: readonly Widget[];
  /** The Dashboard document to show. Read once, when the Dashboard mounts. */
  document: DashboardDocument;
  /**
   * The Tab to show, in place of the document's active Tab. A Tab not shown
   * unmounts, and keeps its last data for when it is shown again.
   */
  activeTabId?: string;
};

/**
 * A User's Dashboard: the shown Tab's Placements, each in a Frame that loads
 * its own data. Throws on a bad `widgets` list.
 */
export function Dashboard({ widgets, document, activeTabId }: DashboardProps) {
  const registry = useMemo(() => registerWidgets(widgets), [widgets]);
  const [store] = useState(() => createDashboardStore(document));
  const stored = useStore(store, (state) => state.document);
  const tab = activeTab(
    activeTabId === undefined ? stored : { ...stored, activeTabId }
  );
  const placements = tab.placements.flatMap((placement) => {
    const widget = registry.get(placement.widgetId);
    return widget ? [{ placement, widget }] : [];
  });
  return (
    <section aria-label="Dashboard" className="ad-root">
      <h2 className="ad:mb-4 ad:text-lg ad:font-semibold">{tab.name}</h2>
      {placements.length === 0 ? (
        <div className="ad:rounded-ad ad:border ad:border-dashed ad:border-ad-border ad:p-8 ad:text-center">
          <p className="ad:text-sm ad:text-ad-muted-foreground">
            No widgets yet.
          </p>
        </div>
      ) : (
        <div className="ad-layout-container">
          <div className="ad-layout">
            {placements.map(({ placement, widget }) => (
              <Frame
                key={placement.id}
                store={store}
                placement={placement}
                widget={widget}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
