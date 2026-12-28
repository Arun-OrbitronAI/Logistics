import { describe, expect, it } from "vitest";
import { UserAccessLevel, UserRole } from "~/db/schema";
import {
  canAccessWidget,
  DashboardError,
  HostWidgetId,
  templatesFor,
} from "~/modules/dashboards";
import {
  createRoleStore,
  createWidgetData,
} from "~/modules/dashboards/index.server";
import { createTaskStore } from "~/modules/tasks/index.server";
import { checkRuleTable, type Verdict } from "./rule-table";
import { createTestDb, fixedClock, insertUser } from "./setup";

// Which Widgets each Role lets a User see, one cell per Role × Widget ×
// action, as access-rules.test.ts tabulates the task rules. The access level
// is not a Role: each cell is decided at every access level, and they must
// agree.
const ROLES: Record<string, UserRole[]> = {
  "no Role": [],
  Operations: [UserRole.Operations],
  Finance: [UserRole.Finance],
  both: [UserRole.Operations, UserRole.Finance],
};

const WIDGET_RULES = {
  dimensions: {
    Role: Object.keys(ROLES),
    Widget: Object.values(HostWidgetId),
  },
  actions: ["in the Catalog", "read data", "in a Template"],
  expected: `
    Role       | Widget               | in the Catalog | read data | in a Template
    no Role    | open-tasks           | allowed        | allowed   | denied
    no Role    | tasks-done           | allowed        | allowed   | denied
    no Role    | tasks-by-user        | denied         | denied    | denied
    no Role    | tasks-over-time      | denied         | denied    | denied
    no Role    | tasks-by-status      | denied         | denied    | denied
    no Role    | tasks-by-user-chart  | denied         | denied    | denied
    no Role    | tasks-opened-by-week | denied         | denied    | denied
    no Role    | task-board           | denied         | denied    | denied
    Operations | open-tasks           | allowed        | allowed   | allowed
    Operations | tasks-done           | allowed        | allowed   | allowed
    Operations | tasks-by-user        | allowed        | allowed   | allowed
    Operations | tasks-over-time      | allowed        | allowed   | allowed
    Operations | tasks-by-status      | denied         | denied    | denied
    Operations | tasks-by-user-chart  | denied         | denied    | denied
    Operations | tasks-opened-by-week | allowed        | allowed   | allowed
    Operations | task-board           | allowed        | allowed   | allowed
    Finance    | open-tasks           | allowed        | allowed   | denied
    Finance    | tasks-done           | allowed        | allowed   | allowed
    Finance    | tasks-by-user        | denied         | denied    | denied
    Finance    | tasks-over-time      | denied         | denied    | denied
    Finance    | tasks-by-status      | allowed        | allowed   | allowed
    Finance    | tasks-by-user-chart  | allowed        | allowed   | allowed
    Finance    | tasks-opened-by-week | denied         | denied    | denied
    Finance    | task-board           | denied         | denied    | denied
    both       | open-tasks           | allowed        | allowed   | allowed
    both       | tasks-done           | allowed        | allowed   | allowed
    both       | tasks-by-user        | allowed        | allowed   | allowed
    both       | tasks-over-time      | allowed        | allowed   | allowed
    both       | tasks-by-status      | allowed        | allowed   | allowed
    both       | tasks-by-user-chart  | allowed        | allowed   | allowed
    both       | tasks-opened-by-week | allowed        | allowed   | allowed
    both       | task-board           | allowed        | allowed   | allowed
  `,
} as const;

const verdict = (allowed: boolean): Verdict => (allowed ? "allowed" : "denied");

/** Whether the Widget data resource route's module serves the Widget. */
function readsData(read: () => unknown): Verdict {
  try {
    read();
    return "allowed";
  } catch (error) {
    if (error instanceof DashboardError && error.status === 403) {
      return "denied";
    }
    throw error;
  }
}

/** The cell, for a User at `accessLevel` whose Roles the role store keeps. */
function decideAt(
  accessLevel: UserAccessLevel,
  [role, widgetId]: string[],
  action: string
): Verdict {
  const db = createTestDb();
  const user = insertUser(db, {
    name: "Actor",
    email: "actor@example.com",
    accessLevel,
  });
  const roleStore = createRoleStore(db);
  for (const granted of ROLES[role] ?? []) roleStore.grant(user.id, granted);
  const roles = roleStore.rolesOf(user.id);
  if (action === "in the Catalog") {
    return verdict(canAccessWidget(roles, widgetId));
  }
  if (action === "read data") {
    const tasks = createTaskStore(db, fixedClock());
    const widgetData = createWidgetData({ tasks });
    return readsData(() => widgetData.read({ actor: user, roles }, widgetId));
  }
  if (action === "in a Template") {
    return verdict(
      templatesFor(roles).some((template) =>
        template.placements.some((placement) => placement.widgetId === widgetId)
      )
    );
  }
  throw new Error(`No way to run ${action}.`);
}

function decideWidget(combination: string[], action: string): Verdict {
  const [first, ...others] = Object.values(UserAccessLevel).map((accessLevel) =>
    decideAt(accessLevel, combination, action)
  );
  if (others.some((other) => other !== first)) {
    throw new Error("The access level changed which Widgets a User sees.");
  }
  return first;
}

describe("Widget access rules", () => {
  it("every cell matches the rule", () => {
    expect(checkRuleTable(WIDGET_RULES, decideWidget)).toEqual([]);
  });

  it("a cell changed without the rule fails against the real rule", () => {
    const expected = WIDGET_RULES.expected.replace(
      "Finance    | task-board           | denied         | denied    | denied",
      "Finance    | task-board           | denied         | allowed   | denied"
    );
    expect(checkRuleTable({ ...WIDGET_RULES, expected }, decideWidget)).toEqual(
      [
        "Finance · task-board · read data: the table says allowed, the rule says denied.",
      ]
    );
  });
});
