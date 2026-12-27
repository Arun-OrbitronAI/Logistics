import type { TaskStore } from "~/modules/tasks/index.server";
import { DashboardError } from "./errors";
import { HostWidgetId } from "./host-widgets";

/** Where the host's Widget data comes from: the modules that own it. */
export type WidgetDataSources = {
  tasks: Pick<TaskStore, "counts" | "countsByOwner">;
};

/**
 * Each Widget the host serves data for, and how it reads that data. The
 * shapes are the ones the Base Widgets render: a StatCard's `{ value }` and a
 * DataTable's `{ rows }`. The empty and failing Widgets are not served: they
 * show the Frame's states in the page alone.
 */
const readers: Partial<
  Record<HostWidgetId, (sources: WidgetDataSources) => unknown>
> = {
  [HostWidgetId.OpenTasks]: ({ tasks }) => ({ value: tasks.counts().open }),
  [HostWidgetId.TasksDone]: ({ tasks }) => ({ value: tasks.counts().done }),
  [HostWidgetId.TasksByUser]: ({ tasks }) => ({
    rows: tasks
      .countsByOwner()
      .map(({ name, open, done }) => ({ user: name, open, done })),
  }),
};

const isServed = (widgetId: string): widgetId is keyof typeof readers =>
  Object.hasOwn(readers, widgetId);

/** Reads the data of the host's Widgets, by Widget ID. */
export function createWidgetData(sources: WidgetDataSources) {
  return {
    /** The Widget's data now, or a 404 for a Widget the host does not serve. */
    read(widgetId: string): unknown {
      const reader = isServed(widgetId) ? readers[widgetId] : undefined;
      if (!reader) {
        throw new DashboardError(`No Widget data for ${widgetId}.`, 404);
      }
      return reader(sources);
    },
  };
}

export type WidgetData = ReturnType<typeof createWidgetData>;
