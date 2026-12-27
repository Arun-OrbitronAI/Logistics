import { describe, expect, it } from "vitest";
import { checkRuleTable, type Verdict } from "./rule-table";

// The rule table is a guard: each test plants a bad change, in the rule or in
// the table, and checks that the table catches it.
const table = {
  dimensions: { "access level": ["admin", "member"], task: ["own", "other"] },
  actions: ["complete", "remove"],
  expected: `
    access level | task  | complete | remove
    admin        | own   | allowed  | allowed
    admin        | other | allowed  | denied
    member       | own   | allowed  | allowed
    member       | other | denied   | denied
  `,
};

const rule = ([level, task]: string[], action: string): Verdict =>
  level === "admin" && (task === "own" || action === "complete")
    ? "allowed"
    : task === "own"
      ? "allowed"
      : "denied";

describe("checkRuleTable", () => {
  it("passes when the rule matches every cell", () => {
    expect(checkRuleTable(table, rule)).toEqual([]);
  });

  it("catches a rule changed by accident", () => {
    const loosened = (combination: string[], action: string): Verdict =>
      combination[0] === "admin" ? "allowed" : rule(combination, action);
    expect(checkRuleTable(table, loosened)).toEqual([
      "admin · other · remove: the table says denied, the rule says allowed.",
    ]);
  });

  it("catches an access level the table has no row for", () => {
    const dimensions = {
      ...table.dimensions,
      "access level": ["admin", "member", "guest"],
    };
    expect(checkRuleTable({ ...table, dimensions }, rule)).toEqual([
      "The table has no row for guest · own.",
      "The table has no row for guest · other.",
    ]);
  });

  it("catches an action the table has no column for", () => {
    const actions = [...table.actions, "reopen"];
    expect(checkRuleTable({ ...table, actions }, rule)).toEqual([
      'The header is "access level | task | complete | remove"; it must be "access level | task | complete | remove | reopen".',
    ]);
  });

  it("catches a row nothing can reach, a missing row and a repeated row", () => {
    const expected = table.expected
      .replace("member       | other", "guest        | other")
      .concat("admin | own | allowed | allowed\n");
    expect(checkRuleTable({ ...table, expected }, rule)).toEqual([
      "The table lists one combination twice.",
      "The table has a row nothing can reach: guest · other.",
      "The table has no row for member · other.",
    ]);
  });
});
