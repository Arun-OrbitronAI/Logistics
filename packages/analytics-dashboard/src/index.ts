export { Dashboard, type DashboardProps } from "./dashboard";
export {
  type DashboardDocument,
  type Placement,
  type PlacementSize,
  SCHEMA_VERSION,
  type Tab,
} from "./document";
export { type Language, useLanguage } from "./language";
export { type Messages } from "./messages";
export {
  createLocalStorageAdapter,
  createMemoryAdapter,
  type PersistenceAdapter,
  StaleRevisionError,
  type StoredDocument,
} from "./persistence";
export type { LoadTemplates } from "./session";
export type { Template } from "./templates";
export {
  defineWidget,
  type FetchContext,
  type Widget,
  type WidgetDefinition,
  type WidgetProps,
} from "./widget";
