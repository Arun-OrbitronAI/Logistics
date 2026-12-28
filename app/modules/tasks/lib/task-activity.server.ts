import { and, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import type * as schema from "~/db/schema";
import { TaskStatus, tasks, users } from "~/db/schema";
import {
  type Actor,
  BOARD_LIMIT,
  countedOwnerId,
  WEEKS_OF_ACTIVITY,
} from "./task-rules";

type Db = BetterSQLite3Database<typeof schema>;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const WEEK_SECONDS = WEEK_MS / 1000;

const visible = isNull(tasks.deletedAt);

/** Keeps only the tasks whose owners the actor may see (`countedOwnerId`). */
function seenBy(actor: Actor) {
  const ownerId = countedOwnerId(actor);
  return ownerId === null ? undefined : eq(tasks.ownerId, ownerId);
}

/** One week of tasks: opened in it, of those still open, and done in it. */
export type WeekOfActivity = {
  /** The week's first day, as `YYYY-MM-DD`. */
  start: string;
  opened: number;
  stillOpen: number;
  done: number;
};

const stillOpen = sql<number>`sum(case when ${tasks.status} = ${TaskStatus.Open} then 1 else 0 end)`;

/**
 * Per week since `start`, the tasks whose `column`, a timestamp, falls in
 * [start, end): how many, and how many of those are open now.
 */
function countByWeek(
  db: Db,
  actor: Actor,
  { column, start, end }: { column: SQLiteColumn; start: Date; end: Date }
) {
  // The driver binds numbers as reals: cast to count whole weeks.
  const startSeconds = Math.floor(start.getTime() / 1000);
  const week = sql<number>`cast((${column} - ${startSeconds}) / ${WEEK_SECONDS} as integer)`;
  return db
    .select({ week, count: sql<number>`count(*)`, stillOpen })
    .from(tasks)
    .where(and(visible, seenBy(actor), gte(column, start), lt(column, end)))
    .groupBy(week)
    .all();
}

/**
 * The last `WEEKS_OF_ACTIVITY` weeks up to `now`, oldest first: how many
 * visible tasks the actor may see were opened in each, how many of those are
 * still open, and how many were done in it. Two queries, whatever the weeks.
 */
export function weeklyActivity(
  db: Db,
  actor: Actor,
  now: Date
): WeekOfActivity[] {
  const start = new Date(now.getTime() - WEEKS_OF_ACTIVITY * WEEK_MS);
  const window = { start, end: now };
  const opened = countByWeek(db, actor, { column: tasks.createdAt, ...window });
  const done = countByWeek(db, actor, { column: tasks.completedAt, ...window });
  return Array.from({ length: WEEKS_OF_ACTIVITY }, (_, week) => {
    const openedRow = opened.find((row) => row.week === week);
    return {
      start: new Date(start.getTime() + week * WEEK_MS)
        .toISOString()
        .slice(0, 10),
      opened: openedRow?.count ?? 0,
      stillOpen: openedRow?.stillOpen ?? 0,
      done: done.find((row) => row.week === week)?.count ?? 0,
    };
  });
}

/** A task on the board: its title and its owner's name. */
export type BoardTask = { id: number; title: string; owner: string };

/** The newest visible tasks at `status` the actor may see, at most `BOARD_LIMIT`. */
function boardColumn(db: Db, actor: Actor, status: TaskStatus): BoardTask[] {
  return db
    .select({ id: tasks.id, title: tasks.title, owner: users.name })
    .from(tasks)
    .innerJoin(users, eq(users.id, tasks.ownerId))
    .where(and(visible, seenBy(actor), eq(tasks.status, status)))
    .orderBy(desc(tasks.createdAt), desc(tasks.id))
    .limit(BOARD_LIMIT)
    .all();
}

/**
 * The visible tasks the actor may see, by status, newest first: at most
 * `BOARD_LIMIT` in each. One query per status.
 */
export function taskBoard(db: Db, actor: Actor) {
  return {
    open: boardColumn(db, actor, TaskStatus.Open),
    done: boardColumn(db, actor, TaskStatus.Done),
  };
}
