import type { UserRole } from "~/db/schema";
import {
  type Actor,
  countedOwnerId,
  type WeekOfActivity,
} from "~/modules/tasks";
import type { TaskStore } from "~/modules/tasks/index.server";
import { DashboardError } from "./errors";
import { HostWidgetId } from "./host-widgets";
import { canAccessWidget } from "./roles";

/** Where the host's Widget data comes from: the modules that own it. */
export type WidgetDataSources = {
  tasks: Pick<
    TaskStore,
    "counts" | "countsByOwner" | "weeklyActivity" | "board"
  >;
};

/** Who reads Widget data: the signed-in User, and their Roles. */
export type Viewer = { actor: Actor; roles: readonly UserRole[] };

type Reader = (sources: WidgetDataSources, actor: Actor) => unknown;

/**
 * What a figure on a StatCard counts: whose tasks, and that the Tab it is on
 * makes no difference, since the same Widget may be on several.
 */
const countedNote = (actor: Actor) =>
  countedOwnerId(actor) === null
    ? "All Users' tasks, the same on every Tab"
    : "Your tasks, the same on every Tab";

/** Each week of activity as a chart's Categories, labelled by its first day. */
const byWeek =
  <TKey extends string>(
    values: (week: WeekOfActivity) => Record<TKey, number>
  ): Reader =>
  ({ tasks }, actor) => ({
    categories: tasks
      .weeklyActivity(actor)
      .map((week) => ({ label: week.start, values: values(week) })),
  });

/**
 * Each Widget the host serves data for, and how it reads that data, in the
 * shape its Base Widget renders. Each reads as the signed-in User, so the
 * tasks module decides whose tasks they may count (ADR 0018).
 */
const readers: Record<HostWidgetId, Reader> = {
  [HostWidgetId.OpenTasks]: ({ tasks }, actor) => ({
    value: tasks.counts(actor).open,
    note: countedNote(actor),
  }),
  [HostWidgetId.TasksDone]: ({ tasks }, actor) => ({
    value: tasks.counts(actor).done,
    note: countedNote(actor),
  }),
  [HostWidgetId.TasksByUser]: ({ tasks }, actor) => ({
    rows: tasks
      .countsByOwner(actor)
      .map(({ name, open, done }) => ({ user: name, open, done })),
  }),
  [HostWidgetId.TasksOverTime]: byWeek(({ opened, done }) => ({
    opened,
    done,
  })),
  [HostWidgetId.TasksOpenedByWeek]: byWeek(({ opened, stillOpen }) => ({
    stillOpen,
    doneSince: opened - stillOpen,
  })),
  [HostWidgetId.TasksByStatus]: ({ tasks }, actor) => ({
    values: tasks.counts(actor),
  }),
  [HostWidgetId.TasksByUserChart]: ({ tasks }, actor) => ({
    categories: tasks
      .countsByOwner(actor)
      .map(({ name, open, done }) => ({ label: name, values: { open, done } })),
  }),
  [HostWidgetId.TaskBoard]: ({ tasks }, actor) => tasks.board(actor),
};

const isServed = (widgetId: string): widgetId is keyof typeof readers =>
  Object.hasOwn(readers, widgetId);

/** Reads the data of the host's Widgets, by Widget ID. */
export function createWidgetData(sources: WidgetDataSources) {
  return {
    /**
     * The Widget's data now, as the signed-in User may see it: a 404 for a
     * Widget the host does not serve, a 403 for one their Roles do not
     * permit.
     */
    read({ actor, roles }: Viewer, widgetId: string): unknown {
      if (!isServed(widgetId)) {
        throw new DashboardError(`No Widget data for ${widgetId}.`, 404);
      }
      if (!canAccessWidget(roles, widgetId)) {
        throw new DashboardError(`Your Roles do not permit ${widgetId}.`, 403);
      }
      return readers[widgetId](sources, actor);
    },
  };
}

export type WidgetData = ReturnType<typeof createWidgetData>;
