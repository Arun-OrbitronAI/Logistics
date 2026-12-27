import {
  type PersistenceAdapter,
  StaleRevisionError,
  type StoredDocument,
} from "@arun-orbitronai/analytics-dashboard";
import type { SaveRequest } from "./save-request";

type Fetch = typeof fetch;

/** The response's JSON, or a thrown error naming what failed. */
async function readJson(response: Response, what: string): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`${what} failed with ${response.status}.`);
  }
  return response.json();
}

/**
 * A `PersistenceAdapter` over the host's Dashboard resource route at `url`:
 * `GET` loads the signed-in User's stored document, `PUT` saves it by
 * compare-and-set, and a 409 becomes `StaleRevisionError` carrying what is
 * stored now (ADR 0008).
 */
export function createFetchAdapter(
  url: string,
  fetchImpl: Fetch = (...args) => fetch(...args)
): PersistenceAdapter {
  return {
    async load() {
      const response = await fetchImpl(url, {
        headers: { accept: "application/json" },
      });
      const body = (await readJson(response, "Loading the Dashboard")) as {
        stored: StoredDocument | null;
      };
      return body.stored;
    },
    async save(document, expectedRevision) {
      const request: SaveRequest = { document, expectedRevision };
      const response = await fetchImpl(url, {
        method: "PUT",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify(request),
      });
      if (response.status === 409) {
        const body = (await response.json()) as {
          stored: StoredDocument | null;
        };
        throw new StaleRevisionError(body.stored);
      }
      return (await readJson(response, "Saving the Dashboard")) as {
        revision: string;
      };
    },
  };
}

/**
 * Fetches one Widget's data from the host's Widget data resource route,
 * `${baseUrl}/${widgetId}`: the body of a Widget's `dataFetcher`.
 */
export async function fetchWidgetData<TData>(
  baseUrl: string,
  { signal, widgetId }: { signal: AbortSignal; widgetId: string },
  fetchImpl: Fetch = (...args) => fetch(...args)
): Promise<TData> {
  const response = await fetchImpl(
    `${baseUrl}/${encodeURIComponent(widgetId)}`,
    { signal, headers: { accept: "application/json" } }
  );
  return (await readJson(response, `Loading ${widgetId}`)) as TData;
}
