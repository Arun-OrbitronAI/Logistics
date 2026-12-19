/**
 * A failure the caller can act on. `status` is the HTTP status a route turns
 * it into (see app/lib/http.server.ts); the module itself knows nothing of HTTP.
 */
export class TaskError extends Error {
  constructor(
    message: string,
    readonly status: 403 | 404 | 409
  ) {
    super(message);
    this.name = "TaskError";
  }
}
