import { type DashboardDocument, SCHEMA_VERSION } from "./document";

type Check = (value: unknown) => boolean;

const isString: Check = (value) => typeof value === "string";
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const oneOf =
  (...allowed: unknown[]): Check =>
  (value) =>
    allowed.includes(value);
const listOf =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);
const shaped =
  (fields: Record<string, Check>): Check =>
  (value) =>
    isRecord(value) &&
    Object.entries(fields).every(([key, check]) => check(value[key]));

const isPlacement = shaped({
  id: isString,
  widgetId: isString,
  size: shaped({ columns: oneOf(1, 2, 3, 4), rows: oneOf(1, 2) }),
});

const isTab = shaped({
  id: isString,
  name: isString,
  placements: listOf(isPlacement),
  templateId: (value) => value === null || isString(value),
  templateRevision: (value) => value === undefined || isString(value),
  edited: oneOf(true, false),
});

const documentAt = (schemaVersion: Check) =>
  shaped({
    schemaVersion,
    activeTabId: isString,
    tabs: (value) => listOf(isTab)(value) && (value as unknown[]).length > 0,
    settledTemplateIds: (value) =>
      value === undefined || listOf(isString)(value),
  });

const isVersion1 = documentAt(oneOf(1));

const isNewer = documentAt(
  (value) => Number.isInteger(value) && (value as number) > SCHEMA_VERSION
);

/**
 * Reads a stored Dashboard document of any schema version this release
 * knows, migrated forward to `SCHEMA_VERSION` (ADR 0008), or `null` for
 * anything else, including a document a newer release saved.
 */
export function readDocument(value: unknown): DashboardDocument | null {
  return isVersion1(value) ? (value as DashboardDocument) : null;
}

/**
 * Reads a stored Dashboard document a newer release saved, for showing
 * read-only (ADR 0008), or `null` when it is not newer or its Tabs and
 * Placements are not in a shape this release can show. Fields this release
 * does not know are kept as they are; the result must never be saved.
 */
export function readNewerDocument(value: unknown): DashboardDocument | null {
  return isNewer(value) ? (value as DashboardDocument) : null;
}

/**
 * Whether a newer release saved the document, so it is shown read-only and
 * never saved over (ADR 0008).
 */
export function isFromNewerRelease(document: DashboardDocument): boolean {
  // `readNewerDocument` hands back versions later than the type names.
  return (document.schemaVersion as number) > SCHEMA_VERSION;
}
