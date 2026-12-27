import { describe, expect, it } from "vitest";
import { UserAccessLevel } from "~/db/schema";
import { TaskError } from "~/modules/tasks";
import { createTaskStore } from "~/modules/tasks/index.server";
import { checkRuleTable, type Verdict } from "./rule-table";
import { createTestDb, fixedClock, insertUser } from "./setup";

// Every rule in the host that decides what a User may do, one cell per
// access level × Role × action. A rule changes only when a cell here changes:
// the test fails when the rule and the table disagree, and when a new access
// level, Role or action has no row or column yet.
//
// The host has no Roles yet: they arrive with the dashboards module, and with
// them canAccessWidget and Templates, which add their own columns here.
const ROLES = ["no Role"] as const;
const ACCESS_LEVELS: readonly string[] = Object.values(UserAccessLevel);
const isAccessLevel = (value: string): value is UserAccessLevel =>
  ACCESS_LEVELS.includes(value);

const TASK_RULES = {
  dimensions: {
    "access level": ACCESS_LEVELS,
    Role: ROLES,
    task: ["own", "another User's"],
  },
  actions: ["complete", "remove"],
  expected: `
    access level | Role    | task           | complete | remove
    admin        | no Role | own            | allowed  | allowed
    admin        | no Role | another User's | allowed  | allowed
    member       | no Role | own            | allowed  | allowed
    member       | no Role | another User's | denied   | denied
  `,
} as const;

/**
 * Runs the action through the task store, as a route would, as a User at the
 * row's access level: a new access level is decided as itself, not as another.
 */
function decideTask([accessLevel, , task]: string[], action: string): Verdict {
  if (!isAccessLevel(accessLevel)) {
    throw new Error(`No access level ${accessLevel}.`);
  }
  const db = createTestDb();
  const store = createTaskStore(db, fixedClock());
  const user = insertUser(db, {
    name: "Actor",
    email: "actor@example.com",
    accessLevel,
  });
  const someoneElse = insertUser(db, {
    name: "Someone Else",
    email: "someone-else@example.com",
    accessLevel: UserAccessLevel.Member,
  });
  const owner = task === "own" ? user : someoneElse;
  const { id } = store.create(owner.id, "A task to act on");
  const actor = { id: user.id, accessLevel: user.accessLevel };
  try {
    if (action === "complete") store.complete(actor, id);
    else if (action === "remove") store.remove(actor, id);
    else throw new Error(`No way to run ${action}.`);
    return "allowed";
  } catch (error) {
    if (error instanceof TaskError && error.status === 403) return "denied";
    throw error;
  }
}

describe("access rules", () => {
  it("tasks: every cell matches the rule", () => {
    expect(checkRuleTable(TASK_RULES, decideTask)).toEqual([]);
  });

  it("tasks: a cell changed without the rule fails against the real rule", () => {
    const expected = TASK_RULES.expected.replace(
      "member       | no Role | another User's | denied   | denied",
      "member       | no Role | another User's | allowed  | denied"
    );
    expect(checkRuleTable({ ...TASK_RULES, expected }, decideTask)).toEqual([
      "member · no Role · another User's · complete: the table says allowed, the rule says denied.",
    ]);
  });

  it("tasks: the table has a column for every action that takes an actor", () => {
    const store = createTaskStore(createTestDb(), fixedClock());
    // These act only as the signed-in User: no actor, so no rule to tabulate.
    const actsAsSignedInUser = ["create", "listForOwner"];
    // These count every User's tasks for the Dashboard's Widgets: no actor.
    const countsForWidgets = ["counts", "countsByOwner"];
    expect(Object.keys(store).sort()).toEqual(
      [...TASK_RULES.actions, ...actsAsSignedInUser, ...countsForWidgets].sort()
    );
  });
});
