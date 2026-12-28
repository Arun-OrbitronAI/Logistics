import type { StoredDocument } from "@arun-orbitronai/analytics-dashboard";

/**
 * A failure the caller can act on. `status` is the HTTP status a route turns
 * it into (see app/lib/http.server.ts); the module itself knows nothing of
 * HTTP. A refused save (409) carries what is stored now, `null` for nothing,
 * so the User can choose between it and theirs (ADR 0008).
 */
export class DashboardError extends Error {
  constructor(
    message: string,
    readonly status: 403 | 404 | 409 | 413,
    readonly stored?: StoredDocument | null
  ) {
    super(message);
    this.name = "DashboardError";
  }

  /** What a route sends back: the message, and on a 409 what is stored. */
  get body() {
    return this.status === 409
      ? { message: this.message, stored: this.stored ?? null }
      : { message: this.message };
  }
}
