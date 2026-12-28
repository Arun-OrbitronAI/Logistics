import { and, count, desc, eq, isNull } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "~/db/schema";
import { TaskStatus, tasks } from "~/db/schema";
import { TaskError } from "./errors";
import { taskBoard, weeklyActivity } from "./task-activity.server";
import { countTasks, countTasksByOwner } from "./task-counts.server";
import {
  type Actor,
  canChangeTask,
  MAX_OPEN_TASKS,
  PAGE_SIZE,
  pageOffset,
} from "./task-rules";

export type Db = BetterSQLite3Database<typeof schema>;
export type Clock = { now: () => Date };
type Deps = { db: Db; clock: Clock };

const visible = isNull(tasks.deletedAt);

/** Loads a visible task the actor may change, or throws. */
function loadForChange({ db }: Deps, actor: Actor, taskId: number) {
  const task = db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), visible))
    .get();
  if (!task) throw new TaskError("Task not found.", 404);
  if (!canChangeTask(actor, task))
    throw new TaskError("You cannot change this task.", 403);
  return task;
}

/** One page of the owner's visible tasks, newest first. */
function listForOwner({ db }: Deps, ownerId: number, page: number) {
  const where = and(eq(tasks.ownerId, ownerId), visible);
  const rows = db
    .select()
    .from(tasks)
    .where(where)
    .orderBy(desc(tasks.createdAt), desc(tasks.id))
    .limit(PAGE_SIZE)
    .offset(pageOffset(page))
    .all();
  // A count always returns exactly one row.
  const [{ total }] = db
    .select({ total: count() })
    .from(tasks)
    .where(where)
    .all();
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Counting and inserting must agree, so both run in one transaction. */
function create({ db, clock }: Deps, ownerId: number, title: string) {
  return db.transaction((tx) => {
    const openFilter = and(
      eq(tasks.ownerId, ownerId),
      eq(tasks.status, TaskStatus.Open),
      visible
    );
    const [{ open }] = tx
      .select({ open: count() })
      .from(tasks)
      .where(openFilter)
      .all();
    if (open >= MAX_OPEN_TASKS) {
      throw new TaskError(
        `You already have ${MAX_OPEN_TASKS} open tasks.`,
        409
      );
    }
    return tx
      .insert(tasks)
      .values({
        ownerId,
        title,
        status: TaskStatus.Open,
        createdAt: clock.now(),
      })
      .returning()
      .get();
  });
}

function complete(deps: Deps, actor: Actor, taskId: number) {
  loadForChange(deps, actor, taskId);
  return deps.db
    .update(tasks)
    .set({ status: TaskStatus.Done, completedAt: deps.clock.now() })
    .where(eq(tasks.id, taskId))
    .returning()
    .get();
}

/** Hides the task; the row stays (soft delete). */
function remove(deps: Deps, actor: Actor, taskId: number) {
  loadForChange(deps, actor, taskId);
  deps.db
    .update(tasks)
    .set({ deletedAt: deps.clock.now() })
    .where(eq(tasks.id, taskId))
    .run();
}

export function createTaskStore(db: Db, clock: Clock) {
  const deps: Deps = { db, clock };
  return {
    listForOwner: (ownerId: number, page: number) =>
      listForOwner(deps, ownerId, page),
    create: (ownerId: number, title: string) => create(deps, ownerId, title),
    complete: (actor: Actor, taskId: number) => complete(deps, actor, taskId),
    remove: (actor: Actor, taskId: number) => remove(deps, actor, taskId),
    /** How many visible tasks are open and done, among the Users the actor may see. */
    counts: (actor: Actor) => countTasks(db, actor),
    /** Each User the actor may see, with their open and done visible tasks, most open first. */
    countsByOwner: (actor: Actor) => countTasksByOwner(db, actor),
    /** The last weeks up to now, oldest first: tasks opened, still open and done in each. */
    weeklyActivity: (actor: Actor) => weeklyActivity(db, actor, clock.now()),
    /** The newest open and done tasks the actor may see, a few of each. */
    board: (actor: Actor) => taskBoard(db, actor),
  };
}

export type TaskStore = ReturnType<typeof createTaskStore>;
