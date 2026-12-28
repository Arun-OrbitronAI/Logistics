import { describe, expect, it } from "vitest";
import { UserAccessLevel } from "~/db/schema";
import { type Actor, TaskError } from "~/modules/tasks";
import { createTaskStore } from "~/modules/tasks/index.server";
import { checkRuleTable, type Verdict } from "./rule-table";
import { createTestDb, fixedClock, insertUser } from "./setup";

// Every rule in the host that decides what a User may do, one cell per
// access level × Role × action. A rule changes only when a cell here changes:
// the test fails when the rule and the table disagree, and when a new access
// level, Role or action has no row or column yet.
//
// Roles do not decide what a User may do with tasks: they decide which
// Widgets a User sees, tabulated in widget-access-rules.test.ts.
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
  actions: ["complete", "remove", "see counts"],
  expected: `
    access level | Role    | task           | complete | remove  | see counts
    admin        | no Role | own            | allowed  | allowed | allowed
    admin        | no Role | another User's | allowed  | allowed | allowed
    member       | no Role | own            | allowed  | allowed | allowed
    member       | no Role | another User's | denied   | denied  | denied
  `,
} as const;

/** The task store's methods behind each action: the ones that take an actor. */
const STORE_METHODS: Record<(typeof TASK_RULES.actions)[number], string[]> = {
  complete: ["complete"],
  remove: ["remove"],
  "see counts": ["counts", "countsByOwner", "weeklyActivity", "board"],
};

type Store = ReturnType<typeof createTaskStore>;

/**
 * Whether the actor's counts include the owner's one open task. The total,
 * the list by User, the weekly activity and the board must agree.
 */
function seesCountsOf(store: Store, actor: Actor, ownerId: number): Verdict {
  const counted = store.counts(actor).open === 1;
  const listed = store
    .countsByOwner(actor)
    .some((row) => row.userId === ownerId);
  const charted = store.weeklyActivity(actor).some((week) => week.opened > 0);
  const boarded = store.board(actor).open.length === 1;
  if (new Set([counted, listed, charted, boarded]).size > 1) {
    throw new Error("The task counts disagree about whose tasks.");
  }
  return counted ? "allowed" : "denied";
}

/**
 * Runs the action through the task store, as a route would, as a User at the
 * row's access level: a new access level is decided as itself, not as another.
 */
function decideTask([accessLevel, , task]: string[], action: string): Verdict {
  if (!isAccessLevel(accessLevel)) {
    throw new Error(`No access level ${accessLevel}.`);
  }
  const db = createTestDb();
  const clock = fixedClock();
  const store = createTaskStore(db, clock);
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
  // The weekly activity counts up to now, not the moment now.
  clock.advance(1000);
  const actor = { id: user.id, accessLevel: user.accessLevel };
  if (action === "see counts") return seesCountsOf(store, actor, owner.id);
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
      "member       | no Role | another User's | denied   | denied  | denied",
      "member       | no Role | another User's | allowed  | denied  | denied"
    );
    expect(checkRuleTable({ ...TASK_RULES, expected }, decideTask)).toEqual([
      "member · no Role · another User's · complete: the table says allowed, the rule says denied.",
    ]);
  });

  it("tasks: the table has a column for every action that takes an actor", () => {
    const store = createTaskStore(createTestDb(), fixedClock());
    // These act only as the signed-in User: no actor, so no rule to tabulate.
    const actsAsSignedInUser = ["create", "listForOwner"];
    expect(Object.keys(STORE_METHODS)).toEqual(TASK_RULES.actions);
    expect(Object.keys(store).sort()).toEqual(
      [...Object.values(STORE_METHODS).flat(), ...actsAsSignedInUser].sort()
    );
  });
});
