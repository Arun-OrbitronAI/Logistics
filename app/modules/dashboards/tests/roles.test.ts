import { describe, expect, it } from "vitest";
import { UserRole } from "~/db/schema";
import {
  canAccessWidget,
  HostWidgetId,
  ROLES,
  TASK_BOARD_SIZE,
  templatesFor,
} from "../index";

const { Operations, Finance } = UserRole;
const everyWidget = Object.values(HostWidgetId);

/** The Widgets a User with `roles` may see, in HostWidgetId order. */
const catalog = (roles: UserRole[]) =>
  everyWidget.filter((widgetId) => canAccessWidget(roles, widgetId));

describe("canAccessWidget", () => {
  it("permits only the StatCards to a User with no Roles", () => {
    expect(catalog([])).toEqual(["open-tasks", "tasks-done"]);
  });

  it("adds the task board, the DataTable, the line and area charts for Operations", () => {
    expect(catalog([Operations])).toEqual([
      "open-tasks",
      "tasks-done",
      "tasks-by-user",
      "tasks-over-time",
      "tasks-opened-by-week",
      "task-board",
    ]);
  });

  it("adds the donut and bar charts for Finance", () => {
    expect(catalog([Finance])).toEqual([
      "open-tasks",
      "tasks-done",
      "tasks-by-status",
      "tasks-by-user-chart",
    ]);
  });

  it("permits the union of both Catalogs to a User with both Roles", () => {
    expect(catalog([Operations, Finance])).toEqual(everyWidget);
    expect(catalog([Finance, Operations])).toEqual(everyWidget);
  });

  it("permits no Widget the host does not register", () => {
    expect(canAccessWidget([Operations, Finance], "no-such-widget")).toBe(
      false
    );
  });
});

describe("templatesFor", () => {
  it("has no Templates for a User with no Roles", () => {
    expect(templatesFor([])).toEqual([]);
  });

  it("gives each Role its own Template", () => {
    expect(templatesFor([Operations]).map((t) => t.id)).toEqual(["operations"]);
    expect(templatesFor([Finance]).map((t) => t.id)).toEqual(["finance"]);
  });

  it("gives a User with both Roles both Templates, Operations first", () => {
    const names = (roles: UserRole[]) => templatesFor(roles).map((t) => t.name);
    expect(names([Operations, Finance])).toEqual(["Operations", "Finance"]);
    expect(names([Finance, Operations])).toEqual(["Operations", "Finance"]);
    expect(ROLES).toEqual([Operations, Finance]);
  });

  it("builds the Operations Template from its Widgets", () => {
    const one = { columns: 1, rows: 1 };
    const wide = { columns: 2, rows: 2 };
    expect(templatesFor([Operations])).toEqual([
      {
        id: "operations",
        revision: "1",
        name: "Operations",
        placements: [
          { widgetId: "open-tasks", size: one },
          { widgetId: "tasks-done", size: one },
          { widgetId: "task-board", size: TASK_BOARD_SIZE },
          { widgetId: "tasks-by-user", size: wide },
          { widgetId: "tasks-over-time", size: wide },
          { widgetId: "tasks-opened-by-week", size: wide },
        ],
      },
    ]);
  });

  it("builds the Finance Template from its Widgets", () => {
    expect(templatesFor([Finance])).toEqual([
      {
        id: "finance",
        revision: "1",
        name: "Finance",
        placements: [
          { widgetId: "tasks-done", size: { columns: 1, rows: 1 } },
          { widgetId: "tasks-by-status", size: { columns: 1, rows: 2 } },
          { widgetId: "tasks-by-user-chart", size: { columns: 2, rows: 2 } },
        ],
      },
    ]);
  });

  it("places in each Template only Widgets its Role permits", () => {
    for (const role of ROLES) {
      for (const { widgetId } of templatesFor([role])[0].placements) {
        expect(canAccessWidget([role], widgetId)).toBe(true);
      }
    }
  });

  it("has a Placement of every host Widget across both Templates", () => {
    const placed = templatesFor([Operations, Finance]).flatMap((template) =>
      template.placements.map((placement) => placement.widgetId)
    );
    expect(new Set(placed)).toEqual(new Set(everyWidget));
  });
});
