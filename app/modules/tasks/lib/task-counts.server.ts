import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "~/db/schema";
import { TaskStatus, tasks, users } from "~/db/schema";

type Db = BetterSQLite3Database<typeof schema>;

/** The most Users `countsByOwner` returns: the ones with most open tasks. */
export const COUNTS_BY_OWNER_LIMIT = 50;

const visible = isNull(tasks.deletedAt);
const countOf = (status: TaskStatus) =>
  sql<number>`coalesce(sum(case when ${tasks.status} = ${status} then 1 else 0 end), 0)`;

/** How many visible tasks are open and done, across every User. */
export function countTasks(db: Db) {
  const [counts] = db
    .select({ open: countOf(TaskStatus.Open), done: countOf(TaskStatus.Done) })
    .from(tasks)
    .where(visible)
    .all();
  return counts;
}

/**
 * Each User's open and done visible tasks, most open first, at most
 * `COUNTS_BY_OWNER_LIMIT` Users. One query, whatever the number of Users.
 */
export function countTasksByOwner(db: Db) {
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
    .groupBy(users.id)
    .orderBy(desc(open), asc(users.name), asc(users.id))
    .limit(COUNTS_BY_OWNER_LIMIT)
    .all();
}
