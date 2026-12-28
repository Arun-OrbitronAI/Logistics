import { eq } from "drizzle-orm";
import { type UserRole, userRoles } from "~/db/schema";
import type { Db } from "./dashboard-store.server";
import { ROLES } from "./roles";

/** Each User's Roles, kept in SQLite: any number, none included. */
export function createRoleStore(db: Db) {
  return {
    /** The User's Roles, Operations first; none is an empty list. */
    rolesOf(userId: number): UserRole[] {
      const held = db
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(eq(userRoles.userId, userId))
        .all()
        .map(({ role }) => role);
      return ROLES.filter((role) => held.includes(role));
    },
    /** Gives the User the Role; a Role they have already stays one row. */
    grant(userId: number, role: UserRole): void {
      db.insert(userRoles).values({ userId, role }).onConflictDoNothing().run();
    },
  };
}

export type RoleStore = ReturnType<typeof createRoleStore>;
