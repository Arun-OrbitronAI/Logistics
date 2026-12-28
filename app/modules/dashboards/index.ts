// The dashboards module, client-safe entry point: the host's Widget IDs, which
// Widgets and Templates each Role gets, the Tab `?tab=` names, the save
// request's schema and the module's error class. The fetch adapter is in
// client.ts; the database side is in index.server.ts.
export { activeTabFrom, withActiveTab } from "./lib/active-tab";
export { DashboardError } from "./lib/errors";
export { HostWidgetId, TASK_BOARD_SIZE } from "./lib/host-widgets";
export { canAccessWidget, ROLES, templatesFor } from "./lib/roles";
export {
  STATE_WIDGET_SIZE,
  StateWidgetId,
  statesDocument,
} from "./lib/states";
export {
  MAX_DOCUMENT_LENGTH,
  type SaveRequest,
  saveRequestSchema,
} from "./lib/save-request";
