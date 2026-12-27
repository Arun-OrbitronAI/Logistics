import { z } from "zod";

/**
 * The largest Dashboard document the host stores, as JSON characters. A
 * Dashboard of many Tabs of Placements is a few kilobytes.
 */
export const MAX_DOCUMENT_LENGTH = 256_000;

/**
 * What the fetch adapter sends to save a Dashboard document, and what the
 * resource route parses: the document, which the framework reads and
 * migrates (ADR 0008), so here only an object, and the Revision it is based
 * on (`null`: nothing stored).
 */
export const saveRequestSchema = z.object({
  document: z.record(z.string(), z.unknown()),
  expectedRevision: z.string().nullable(),
});

export type SaveRequest = z.infer<typeof saveRequestSchema>;
