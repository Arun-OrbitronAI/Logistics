// The dashboards module, server entry point: each User's Dashboard document
// and Roles in SQLite, and the host's Widget data. Routes get both from
// app/lib/services.server.ts (ADR 0004).
export {
  type Clock,
  createDashboardStore,
  type DashboardStore,
  type Db,
} from "./lib/dashboard-store.server";
export { createRoleStore, type RoleStore } from "./lib/user-roles.server";
export {
  createWidgetData,
  type WidgetData,
  type Viewer,
  type WidgetDataSources,
} from "./lib/widget-data.server";
