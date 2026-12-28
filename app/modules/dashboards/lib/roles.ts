import type { Template } from "@arun-orbitronai/analytics-dashboard";
import {
  CATEGORY_CHART_DEFAULT_SIZE,
  DATA_TABLE_DEFAULT_SIZE,
  DONUT_CHART_DEFAULT_SIZE,
  STAT_CARD_DEFAULT_SIZE,
} from "@arun-orbitronai/analytics-dashboard/widgets";
import { UserRole } from "~/db/schema";
import { HostWidgetId, TASK_BOARD_SIZE } from "./host-widgets";

/** The Roles in the order their Templates' Tabs come, Operations first. */
export const ROLES: readonly UserRole[] = [
  UserRole.Operations,
  UserRole.Finance,
];

/** The Widgets every User may see, whatever their Roles, none included. */
const EVERY_USERS_WIDGETS: readonly HostWidgetId[] = [
  HostWidgetId.OpenTasks,
  HostWidgetId.TasksDone,
];

/** The Widgets each Role adds to its Users' Catalog. */
const ROLE_WIDGETS: Record<UserRole, readonly HostWidgetId[]> = {
  [UserRole.Operations]: [
    HostWidgetId.TaskBoard,
    HostWidgetId.TasksByUser,
    HostWidgetId.TasksOverTime,
    HostWidgetId.TasksOpenedByWeek,
  ],
  [UserRole.Finance]: [
    HostWidgetId.TasksByStatus,
    HostWidgetId.TasksByUserChart,
  ],
};

/**
 * Whether a User with `roles` may see the Widget: every User sees the
 * StatCards, and each Role adds its own Widgets. A User with several Roles
 * sees each Role's Widgets.
 */
export function canAccessWidget(
  roles: readonly UserRole[],
  widgetId: string
): boolean {
  return [EVERY_USERS_WIDGETS, ...roles.map((role) => ROLE_WIDGETS[role])].some(
    (widgetIds) => widgetIds.some((id) => id === widgetId)
  );
}

const placement = (
  widgetId: HostWidgetId,
  size: Template["placements"][number]["size"]
) => ({ widgetId, size });

/**
 * Each Role's Template. Change a Template's `revision` whenever you change
 * the Template, so its Users' Template Tabs are rebuilt (ADR 0009).
 */
const TEMPLATES: Record<UserRole, Template> = {
  [UserRole.Operations]: {
    id: "operations",
    revision: "1",
    name: "Operations",
    placements: [
      placement(HostWidgetId.OpenTasks, STAT_CARD_DEFAULT_SIZE),
      placement(HostWidgetId.TasksDone, STAT_CARD_DEFAULT_SIZE),
      placement(HostWidgetId.TaskBoard, TASK_BOARD_SIZE),
      placement(HostWidgetId.TasksByUser, DATA_TABLE_DEFAULT_SIZE),
      placement(HostWidgetId.TasksOverTime, CATEGORY_CHART_DEFAULT_SIZE),
      placement(HostWidgetId.TasksOpenedByWeek, CATEGORY_CHART_DEFAULT_SIZE),
    ],
  },
  [UserRole.Finance]: {
    id: "finance",
    revision: "1",
    name: "Finance",
    placements: [
      placement(HostWidgetId.TasksDone, STAT_CARD_DEFAULT_SIZE),
      placement(HostWidgetId.TasksByStatus, DONUT_CHART_DEFAULT_SIZE),
      placement(HostWidgetId.TasksByUserChart, CATEGORY_CHART_DEFAULT_SIZE),
    ],
  },
};

/**
 * The Templates of a User with `roles`, one per Role, Operations first: what
 * the host's `loadTemplates` answers. No Roles, no Templates.
 */
export function templatesFor(roles: readonly UserRole[]): Template[] {
  return ROLES.filter((role) => roles.includes(role)).map(
    (role) => TEMPLATES[role]
  );
}
