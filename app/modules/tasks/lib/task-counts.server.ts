import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "~/db/schema";
import { TaskStatus, tasks, users } from "~/db/schema";
import {
  type Actor,
  COUNTS_BY_OWNER_LIMIT,
  countedOwnerId,
} from "./task-rules";

type Db = BetterSQLite3Database<typeof schema>;

const visible = isNull(tasks.deletedAt);
const countOf = (status: TaskStatus) =>
  sql<number>`coalesce(sum(case when ${tasks.status} = ${status} then 1 else 0 end), 0)`;

/** Keeps only the Users whose task counts the actor may see (`countedOwnerId`). */
function seenBy(actor: Actor, userId: SQLiteColumn) {
  const ownerId = countedOwnerId(actor);
  return ownerId === null ? undefined : eq(userId, ownerId);
}

/** How many visible tasks are open and done, among the Users the actor may see. */
export function countTasks(db: Db, actor: Actor) {
  const [counts] = db
    .select({ open: countOf(TaskStatus.Open), done: countOf(TaskStatus.Done) })
    .from(tasks)
    .where(and(visible, seenBy(actor, tasks.ownerId)))
    .all();
  return counts;
}

/**
 * Each User the actor may see, with their open and done visible tasks, most
 * open first, at most `COUNTS_BY_OWNER_LIMIT` Users. One query, whatever the
 * number of Users.
 */
export function countTasksByOwner(db: Db, actor: Actor) {
  const open = countOf(TaskStatus.Open);
  return db
    .select({
      userId: users.id,
      name: users.name,
      open,
      done: countOf(TaskStatus.Done),
    })
    .from(users)
    .leftJoin(tasks, and(eq(tasks.ownerId, users.id), visible))
    .where(seenBy(actor, users.id))
    .groupBy(users.id)
    .orderBy(desc(open), asc(users.name), asc(users.id))
    .limit(COUNTS_BY_OWNER_LIMIT)
    .all();
}
