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

/** An admin may change any task; a member only their own. */
export function canChangeTask(actor: Actor, task: Owned): boolean {
  return (
    actor.accessLevel === UserAccessLevel.Admin || actor.id === task.ownerId
  );
}

export function isDone(task: { status: TaskStatus }): boolean {
  return task.status === TaskStatus.Done;
}

/** Page numbers start at 1; anything smaller reads as the first page. */
export function pageOffset(page: number): number {
  return (Math.max(1, Math.floor(page)) - 1) * PAGE_SIZE;
}
