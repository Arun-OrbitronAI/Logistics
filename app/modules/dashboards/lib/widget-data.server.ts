import type { Actor } from "~/modules/tasks";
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
 * DataTable's `{ rows }`. Each reads as the signed-in User, so the tasks
 * module decides whose tasks they may count. The Widgets with data the page
 * makes up are not served.
 */
const readers: Partial<
  Record<HostWidgetId, (sources: WidgetDataSources, actor: Actor) => unknown>
> = {
  [HostWidgetId.OpenTasks]: ({ tasks }, actor) => ({
    value: tasks.counts(actor).open,
  }),
  [HostWidgetId.TasksDone]: ({ tasks }, actor) => ({
    value: tasks.counts(actor).done,
  }),
  [HostWidgetId.TasksByUser]: ({ tasks }, actor) => ({
    rows: tasks
      .countsByOwner(actor)
      .map(({ name, open, done }) => ({ user: name, open, done })),
  }),
};

const isServed = (widgetId: string): widgetId is keyof typeof readers =>
  Object.hasOwn(readers, widgetId);

/** Reads the data of the host's Widgets, by Widget ID. */
export function createWidgetData(sources: WidgetDataSources) {
  return {
    /**
     * The Widget's data now, as the signed-in User may see it, or a 404 for
     * a Widget the host does not serve.
     */
    read(actor: Actor, widgetId: string): unknown {
      const reader = isServed(widgetId) ? readers[widgetId] : undefined;
      if (!reader) {
        throw new DashboardError(`No Widget data for ${widgetId}.`, 404);
      }
      return reader(sources, actor);
    },
  };
}

export type WidgetData = ReturnType<typeof createWidgetData>;
