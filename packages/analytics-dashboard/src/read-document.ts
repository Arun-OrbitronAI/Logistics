import { type DashboardDocument, SCHEMA_VERSION } from "./document";

/** A stored Dashboard document this release cannot read. */
export class UnreadableDocumentError extends Error {
  constructor(reason: string) {
    super(`The stored Dashboard document cannot be read: ${reason}.`);
    this.name = "UnreadableDocumentError";
  }
}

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
  edited: oneOf(true, false),
});

const isVersion1 = shaped({
  activeTabId: isString,
  tabs: (value) => listOf(isTab)(value) && (value as unknown[]).length > 0,
});

/**
 * Reads a stored Dashboard document of any schema version this release
 * knows, and migrates it forward to `SCHEMA_VERSION` (ADR 0008). Throws
 * `UnreadableDocumentError` for anything else, including a document a newer
 * release saved.
 */
export function readDocument(value: unknown): DashboardDocument {
  if (!isRecord(value)) throw new UnreadableDocumentError("not an object");
  const version = value.schemaVersion;
  if (version !== SCHEMA_VERSION) {
    throw new UnreadableDocumentError(`unknown schema version ${version}`);
  }
  if (!isVersion1(value)) throw new UnreadableDocumentError("malformed");
  return value as DashboardDocument;
}
