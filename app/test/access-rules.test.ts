import { describe, expect, it } from "vitest";
import { UserAccessLevel } from "~/db/schema";
import { TaskError } from "~/modules/tasks";
import { createTaskStore } from "~/modules/tasks/index.server";
import { checkRuleTable, type Verdict } from "./rule-table";
import { createTestDb, fixedClock, seedBaseData } from "./setup";

// Every rule in the host that decides what a User may do, one cell per
// access level × Role × action. A rule changes only when a cell here changes:
// the test fails when the rule and the table disagree, and when a new access
// level, Role or action has no row or column yet.
//
// The host has no Roles yet: they arrive with the dashboards module, and with
// them canAccessWidget and Templates, which add their own columns here.
const ROLES = ["no Role"] as const;

const TASK_RULES = {
  dimensions: {
    "access level": Object.values(UserAccessLevel),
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

/** Runs the action through the task store, as a route would. */
function decideTask([accessLevel, , task]: string[], action: string): Verdict {
  const db = createTestDb();
  const store = createTaskStore(db, fixedClock());
  const { admin, member, other } = seedBaseData(db);
  const actor = accessLevel === UserAccessLevel.Admin ? admin : member;
  const owner = task === "own" ? actor : other;
  const { id } = store.create(owner.id, "A task to act on");
  const as = { id: actor.id, accessLevel: actor.accessLevel };
  try {
    if (action === "complete") store.complete(as, id);
    else if (action === "remove") store.remove(as, id);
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

  it("tasks: the table has a column for every action that takes an actor", () => {
    const store = createTaskStore(createTestDb(), fixedClock());
    // These act only as the signed-in User: no actor, so no rule to tabulate.
    const actsAsSignedInUser = ["create", "listForOwner"];
    expect(Object.keys(store).sort()).toEqual(
      [...TASK_RULES.actions, ...actsAsSignedInUser].sort()
    );
  });
});
