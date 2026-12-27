// The dashboards module, client-safe entry point: the host's Widget IDs, the
// starting Dashboard document, the save request's schema and the module's
// error class. The fetch adapter is in client.ts; the database side is in
// index.server.ts.
export { DashboardError } from "./lib/errors";
export { HostWidgetId, overviewDocument } from "./lib/host-widgets";
export {
  MAX_DOCUMENT_LENGTH,
  type SaveRequest,
  saveRequestSchema,
} from "./lib/save-request";
