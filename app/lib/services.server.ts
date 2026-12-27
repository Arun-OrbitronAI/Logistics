import { eq } from "drizzle-orm";
import { redirect } from "react-router";
import { db } from "~/db";
import { type User, users } from "~/db/schema";
import { createTaskStore } from "~/modules/tasks/index.server";
import { getSessionUserId } from "./session.server";

// The one place that connects modules to the real database and clock. Routes
// import from here; they never import ~/db themselves (lint:boundaries).
const systemClock = { now: () => new Date() };

export const taskStore = createTaskStore(db, systemClock);

/** The signed-in user, or null. */
export async function getUser(request: Request): Promise<User | null> {
  const id = await getSessionUserId(request);
  if (id === null) return null;
  return db.select().from(users).where(eq(users.id, id)).get() ?? null;
}

/** The signed-in user, or a redirect to sign in. Call it in loaders AND actions. */
export async function requireUser(request: Request): Promise<User> {
  const user = await getUser(request);
  if (!user) throw redirect("/login");
  return user;
}

/** Development sign-in: the seeded people to choose from. Replace with real auth. */
export function listSignInUsers() {
  return db
    .select({ id: users.id, name: users.name, accessLevel: users.accessLevel })
    .from(users)
    .limit(50)
    .all();
}
