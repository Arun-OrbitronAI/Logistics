import { z } from "zod";
import { TaskStatus, UserAccessLevel } from "~/db/schema";

export const TITLE_MAX_LENGTH = 120;
export const PAGE_SIZE = 20;
export const MAX_OPEN_TASKS = 100;

/** The one normalisation of a typed title, used by the form and the server alike. */
export function normalizeTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/** The edge schema for a new task's title: normalise, then check. */
export const titleSchema = z
  .string()
  .transform(normalizeTitle)
  .pipe(
    z
      .string()
      .min(1, "Give the task a title.")
      .max(
        TITLE_MAX_LENGTH,
        `Keep the title under ${TITLE_MAX_LENGTH} characters.`
      )
  );

export type Actor = { id: number; accessLevel: UserAccessLevel };
type Owned = { ownerId: number };

/** Whether the actor's access level reaches every User's tasks. */
function reachesEveryUser(actor: Actor): boolean {
  return actor.accessLevel === UserAccessLevel.Admin;
}

/** An admin may change any task; a member only their own. */
export function canChangeTask(actor: Actor, task: Owned): boolean {
  return reachesEveryUser(actor) || actor.id === task.ownerId;
}

/**
 * Whose task counts the actor may see: an admin every User's, which is
 * `null`; a member only their own, as on the tasks page.
 */
export function countedOwnerId(actor: Actor): number | null {
  return reachesEveryUser(actor) ? null : actor.id;
}

/** The most Users one read of task counts by User returns. */
export const COUNTS_BY_OWNER_LIMIT = 50;

/** The most tasks the task board shows at each status. */
export const BOARD_LIMIT = 8;

/** How many weeks, up to now, the weekly activity covers. */
export const WEEKS_OF_ACTIVITY = 6;

/** One week of tasks: opened in it, of those still open, and done in it. */
export type WeekOfActivity = {
  /** The week's first day, as `YYYY-MM-DD`. */
  start: string;
  opened: number;
  stillOpen: number;
  done: number;
};

/** A task on the board: its title and its owner's name. */
export type BoardTask = { id: number; title: string; owner: string };

/** The task board: the newest tasks at each status. */
export type TaskBoard = { open: BoardTask[]; done: BoardTask[] };

export function isDone(task: { status: TaskStatus }): boolean {
  return task.status === TaskStatus.Done;
}

/** Page numbers start at 1; anything smaller reads as the first page. */
export function pageOffset(page: number): number {
  return (Math.max(1, Math.floor(page)) - 1) * PAGE_SIZE;
}
